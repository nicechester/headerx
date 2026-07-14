#!/usr/bin/env python3
"""Tiny local server that echoes the HTTP request headers in big letters.

Usage: python3 header-echo.py [port]    (default port 8000)
Then open http://localhost:8000 — headers injected by HeaderX show up
highlighted in green.
"""
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

# Headers the browser always sends; anything else is likely custom/injected
BORING = {
    "host", "connection", "accept", "accept-encoding", "accept-language",
    "user-agent", "upgrade-insecure-requests", "sec-fetch-site",
    "sec-fetch-mode", "sec-fetch-user", "sec-fetch-dest", "sec-ch-ua",
    "sec-ch-ua-mobile", "sec-ch-ua-platform", "cache-control", "pragma",
    "cookie", "referer", "priority", "dnt",
}

PAGE = """<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Header Echo</title>
<style>
  body {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #1f2d3d;
    color: #eee;
    margin: 0;
    padding: 40px;
  }}
  h1 {{
    font-size: 42px;
    margin: 0 0 30px;
  }}
  .header {{
    font-family: "SF Mono", Menlo, Consolas, monospace;
    font-size: 30px;
    padding: 14px 20px;
    margin-bottom: 10px;
    border-radius: 8px;
    background: #2c3e50;
    word-break: break-all;
  }}
  .header .name {{
    font-weight: 700;
    color: #7fb3d5;
  }}
  .header.custom {{
    background: #14532d;
    outline: 2px solid #2ecc71;
  }}
  .header.custom .name {{
    color: #2ecc71;
  }}
  .hint {{
    color: #888;
    font-size: 16px;
    margin-top: 30px;
  }}
</style>
</head>
<body>
<h1>Request headers received</h1>
{rows}
<div class="hint">Green = not a standard browser header (likely injected). Reload after changing HeaderX settings.</div>
</body>
</html>
"""


def esc(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


class EchoHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        rows = []
        for name, value in sorted(self.headers.items(), key=lambda kv: (kv[0].lower() in BORING, kv[0].lower())):
            custom = " custom" if name.lower() not in BORING else ""
            rows.append(
                f'<div class="header{custom}"><span class="name">{esc(name)}</span>: {esc(value)}</div>'
            )
        body = PAGE.format(rows="\n".join(rows)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # keep the terminal quiet


if __name__ == "__main__":
    print(f"Echoing headers at http://localhost:{PORT} — Ctrl+C to stop")
    HTTPServer(("127.0.0.1", PORT), EchoHandler).serve_forever()
