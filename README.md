# Custom Header Injector

A lightweight browser extension for Chrome and Safari that lets you inject custom HTTP headers into web requests. Perfect for local development, testing APIs, and adding authentication tokens on the fly.

## Features

- ✨ **Dynamic header management** — Add, edit, and remove headers through a popup UI
- 📝 **Inline editing** — Click Edit to modify header names and values directly
- 🔒 **Persistent storage** — Headers are saved and restored across browser sessions
- 🎯 **URL filtering** — Target specific domains, or leave empty to apply to all URLs
- 📁 **Profiles** — Save named sets of headers and switch between them
- 📋 **JSON import/export** — Paste a JSON set to load headers at once, or export the current set
- 🚀 **Declarative Net Request API** — Uses native browser APIs (MV3 compliant)
- 🔄 **Real-time updates** — Apply new rules without restarting the browser

## Installation

### Chrome

1. Clone or download this extension folder
2. Open Chrome and go to `chrome://extensions/`
3. Toggle **Developer mode** (top right corner)
4. Click **Load unpacked**
5. Select this folder
6. The extension icon will appear in your toolbar

### Safari

1. Clone or download this extension folder
2. Open Terminal and run:
   ```bash
   xcrun safari-web-extension-converter /path/to/headerx
   ```
3. Open the generated Xcode project
4. Click the **Play/Run** button to build and load the extension
5. Enable it in Safari **Settings** → **Extensions**

## Usage

### Adding Headers

1. Click the **Custom Header Injector** icon in your browser toolbar
2. Optionally enter a **Target URL** (e.g., `localhost`, `127.0.0.1`, `api.example.com`) — leave it empty to apply headers to **all URLs**
3. Type a header name (e.g., `Authorization`)
4. Type the header value (e.g., `Bearer your-token-here`)
5. Click **Add**
6. Click **Save & Apply Rules**

### Editing Headers

1. Click the **Edit** button next to the header you want to modify
2. Update the header name and/or value in the input fields
3. Click **Save** to apply changes, or **Cancel** to discard
4. Click **Save & Apply Rules** to activate the updated rules

### Removing Headers

- Click the **Remove** button next to any header you want to delete
- Click **Save & Apply Rules** to apply changes

### Profiles

Save the current header set (including the target URL) under a name and reuse it later:

- **Save** — type a profile name and click **Save Profile** (selecting an existing profile and clicking Save Profile overwrites it)
- **Load** — pick a profile from the dropdown, click **Load**, then **Save & Apply Rules** to activate
- **Delete** — pick a profile and click **Delete**

### JSON Import / Export

Load a whole header set at once by pasting JSON into the text box and clicking **Import JSON**. Accepted formats:

```json
[{ "name": "X-Custom-Header", "value": "value" }]
```

```json
{
  "urlFilter": "localhost",
  "headers": [{ "name": "Authorization", "value": "Bearer token" }]
}
```

```json
{ "X-Custom-Header": "value", "Authorization": "Bearer token" }
```

Click **Export JSON** to dump the current set into the box for copying or sharing.

## File Structure

```
headerx/
├── manifest.json      # Extension configuration (MV3)
├── background.js      # Service worker that applies rules
├── popup.html         # Popup UI
├── popup.js           # Popup UI logic
└── README.md          # This file
```

## How It Works

1. **background.js** listens for messages from the popup
2. When you click **Save & Apply Rules**, the popup sends your headers to the service worker
3. The service worker uses Chrome's **declarativeNetRequest API** to inject headers into HTTP requests
4. Headers are stored in `chrome.storage.local` and persist automatically
5. Rules are reloaded on browser startup

## Configuration

### Default Rules (on first install)

When first installed, the extension comes with a sample configuration. You can reset it by deleting and re-adding headers.

### Modifying Rules Programmatically

To hardcode default headers, edit the `background.js` and the `loadState()` function in `popup.js`:

```javascript
// In popup.js loadState():
const { headers: saved = [
  { name: "X-Developer-Mode", value: "enabled" },
  { name: "Authorization", value: "Bearer dev-token-123" }
], urlFilter = "localhost" } = await chrome.storage.local.get([...]);
```

## API Reference

### Message Format (popup → background)

```javascript
{
  action: "updateRules",
  headers: [
    { name: "Authorization", value: "Bearer token" },
    { name: "X-Custom-Header", value: "custom-value" }
  ],
  urlFilter: "localhost"
}
```

### Supported Header Types

Any HTTP header can be injected. Common use cases:

| Header | Example |
|--------|---------|
| `Authorization` | `Bearer eyJhbGc...` |
| `X-Custom-Header` | `custom-value` |
| `X-Developer-Mode` | `enabled` |
| `User-Agent` | `Custom-Agent/1.0` |
| `Accept-Language` | `en-US` |

## Limitations

- Headers are applied to all resource types (main frames, subframes, XHR, etc.)
- To edit a header, delete and re-add it (no in-place editing yet)
- Safari requires Xcode to load the extension
- Unsigned extensions in Safari require developer mode to be enabled

## Troubleshooting

**Headers not being applied:**
- Make sure the **Target URL** matches your request domain (e.g., use `localhost` for `http://localhost:3000`)
- Check that the header names and values are not empty
- Verify the extension is enabled in your browser settings

**Storage not persisting:**
- Clear browser cache and reload the extension
- Check that `chrome.storage.local` permissions are granted in manifest.json

**Safari extension won't load:**
- Ensure **"Show features for web developers"** is checked in Safari Settings → Advanced
- Run the `safari-web-extension-converter` again and rebuild the Xcode project

## Development

To modify the extension:

1. Edit `popup.html`, `popup.js`, or `background.js`
2. For Chrome: Reload the extension from `chrome://extensions/`
3. For Safari: Rebuild the Xcode project and re-run it

## License

MIT — Free to use and modify.
