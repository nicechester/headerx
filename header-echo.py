#!/usr/bin/env python3
"""Tiny local server that echoes the HTTP request headers in big letters.

Usage: python3 header-echo.py [port]    (default port 8000)
Then open http://localhost:8000 — headers injected by HeaderX show up
highlighted in green.

The page shows three sets of headers:
  - Navigation   — headers on the page load itself (network-rule path)
  - fetch()      — headers on an in-page fetch() back to the server
  - XHR          — headers on an in-page XMLHttpRequest back to the server

Standard header names arrive on all three. Non-standard names that Safari's
declarativeNetRequest rejects only ride the in-page path, so they appear under
fetch()/XHR but not Navigation — use this to verify the in-page injection path.
"""
import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

# Headers the browser always sends; anything else is likely custom/injected
BORING = [
    "host", "connection", "accept", "accept-encoding", "accept-language",
    "user-agent", "upgrade-insecure-requests", "sec-fetch-site",
    "sec-fetch-mode", "sec-fetch-user", "sec-fetch-dest", "sec-ch-ua",
    "sec-ch-ua-mobile", "sec-ch-ua-platform", "cache-control", "pragma",
    "cookie", "referer", "priority", "dnt", "content-length", "content-type",
]

PAGE = """<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Header Echo</title>
<style>
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #1f2d3d;
    color: #eee;
    margin: 0;
    padding: 40px;
  }
  h1 { font-size: 42px; margin: 0 0 10px; }
  h2 {
    font-size: 22px;
    margin: 30px 0 12px;
    color: #aab7c4;
    border-bottom: 1px solid #34495e;
    padding-bottom: 6px;
  }
  .header {
    font-family: "SF Mono", Menlo, Consolas, monospace;
    font-size: 26px;
    padding: 12px 18px;
    margin-bottom: 8px;
    border-radius: 8px;
    background: #2c3e50;
    word-break: break-all;
  }
  .header .name { font-weight: 700; color: #7fb3d5; }
  .header.custom { background: #14532d; outline: 2px solid #2ecc71; }
  .header.custom .name { color: #2ecc71; }
  .none { color: #888; font-style: italic; padding: 8px 0; }
  .hint { color: #888; font-size: 16px; margin-top: 30px; }
  button {
    font-size: 18px;
    padding: 10px 20px;
    margin: 10px 0 20px;
    border: none;
    border-radius: 8px;
    background: #2ecc71;
    color: #06331b;
    font-weight: 700;
    cursor: pointer;
  }
</style>
</head>
<body>
<h1>Request headers received</h1>
<button onclick="runAjax()">Re-run fetch / XHR</button>

<h2>Navigation &mdash; page load (network-rule path)</h2>
<div id="nav"></div>

<h2>fetch() &mdash; in-page injection path</h2>
<div id="fetch"></div>

<h2>XMLHttpRequest &mdash; in-page injection path</h2>
<div id="xhr"></div>

<div class="hint">Green = not a standard browser header (likely injected).
On Safari, non-standard names appear under fetch()/XHR but not Navigation.
Reload the page after changing HeaderX settings, or click "Re-run fetch / XHR".</div>

<script>
const BORING = __BORING__;

function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isCustom(name) {
  return BORING.indexOf(name.toLowerCase()) === -1;
}

function render(id, headers) {
  const el = document.getElementById(id);
  const names = Object.keys(headers).sort((a, b) => {
    const ca = isCustom(a), cb = isCustom(b);
    if (ca !== cb) return ca ? -1 : 1;            // custom headers first
    return a.toLowerCase().localeCompare(b.toLowerCase());
  });
  if (!names.length) {
    el.innerHTML = '<div class="none">(none)</div>';
    return;
  }
  el.innerHTML = names.map(n => {
    const cls = isCustom(n) ? "header custom" : "header";
    return '<div class="' + cls + '"><span class="name">' + esc(n) + "</span>: " + esc(headers[n]) + "</div>";
  }).join("");
}

function runAjax() {
  // fetch() path
  fetch("/headers.json", { cache: "no-store" })
    .then(r => r.json())
    .then(d => render("fetch", d.headers))
    .catch(e => { document.getElementById("fetch").innerHTML = '<div class="none">fetch failed: ' + esc(e) + "</div>"; });

  // XMLHttpRequest path
  const xhr = new XMLHttpRequest();
  xhr.open("GET", "/headers.json?xhr=1");
  xhr.onload = () => {
    try { render("xhr", JSON.parse(xhr.responseText).headers); }
    catch (e) { document.getElementById("xhr").innerHTML = '<div class="none">xhr parse failed</div>'; }
  };
  xhr.onerror = () => { document.getElementById("xhr").innerHTML = '<div class="none">xhr failed</div>'; };
  xhr.send();
}

render("nav", window.__NAV_HEADERS__ || {});
runAjax();
</script>
</body>
</html>
"""


class EchoHandler(BaseHTTPRequestHandler):
    def _headers_dict(self):
        return {name: value for name, value in self.headers.items()}

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/headers.json":
            self._send_json({"headers": self._headers_dict()})
            return
        self._send_page()

    def do_OPTIONS(self):
        # CORS preflight, in case the page is served from another origin
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()

    def _send_page(self):
        nav = json.dumps(self._headers_dict())
        html = (
            PAGE
            .replace("__BORING__", json.dumps(BORING))
            .replace("window.__NAV_HEADERS__ || {}", nav + " || {}")
        )
        body = html.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_json(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # keep the terminal quiet


if __name__ == "__main__":
    print(f"Echoing headers at http://localhost:{PORT} — Ctrl+C to stop")
    HTTPServer(("127.0.0.1", PORT), EchoHandler).serve_forever()
