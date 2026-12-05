> [简体中文](README.CN.md)

# Convenient Sidebar

A Chrome / Edge browser side panel extension that provides quick access shortcuts and in-sidebar web page embedding.

## Features

### Quick Access Management
- Add frequently used websites to the sidebar toolbar (up to 7 slots) and grid view
- Custom site icons — auto-fetch favicon or upload locally
- Drag-and-drop reordering
- Overflow shortcuts are automatically tucked into a dropdown menu

### In-Sidebar Browsing
- Open web pages inside the sidebar via iframe without leaving the current page
- **Bypass iframe detection**: Automatically strips `X-Frame-Options`, `Content-Security-Policy`, and cookie same-site restrictions (`SameSite`/`Secure`/`Partitioned`) to circumvent iframe blocking
- Optional mobile User-Agent simulation (Android Chrome)

### Search Engine
- Built-in Google, Bing, and Baidu search
- Custom search URL template support

### Load Mode
- **Sidebar mode**: Open pages in an embedded iframe within the sidebar
- **Browser mode**: Open pages in a new tab

### Startup Page
- Quick access home view
- Custom startup URL

### Toolbar Icon
- Light / Dark / Custom icon (upload your own image)

### Cross-device Sync
- With sync enabled on the same Edge account and this unpacked build installed on each device, preferences, shortcut URLs/order, floating mode and width sync automatically
- Uploaded icons and downloaded favicon image data stay on each device; site icons can be fetched again
- Sync status appears in Settings → Import/Export; JSON backup remains available if the browser sync quota is exceeded

## Installation

**Upgrading from a build without a fixed ID:** Export a JSON backup from the old extension's settings page before installing this build, then import it into the new extension. The manifest key changes the unpacked extension ID once, so the old local data cannot migrate automatically. Import on one computer and allow sync to finish before adding the same build on other computers. The Edge Store version has a separate ID and cannot share this sync storage.

### Chrome
1. Navigate to `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `extension/` directory (the folder containing `manifest.json`)

### Edge

Available on the Edge Add-ons Store: <a href="https://microsoftedge.microsoft.com/addons/detail/%E4%BE%BF%E6%8D%B7%E8%BE%B9%E6%A0%8F/ljdhdniijekhmmanmpbipnbogolilcdo" target="_blank">Convenient Sidebar - Edge Add-ons</a>

## Usage

1. Click the extension toolbar icon to open the side panel
2. Click the **+** button on the toolbar or the **Add** button in the grid to quickly add the current page
3. Click a shortcut to open it in the sidebar
4. Customize startup page, search engine, icon theme, etc. in the settings page

## Project Structure

```
convenient-sidebar/
├── extension/             # Load this folder as the unpacked extension
│   ├── manifest.json      # Extension manifest (Manifest V3)
│   ├── sidepanel.html      # Side panel entry page
│   ├── options.html        # Settings page
│   ├── viewer.html         # Standalone page viewer
│   ├── css/               # Page styles
│   │   ├── sidepanel.css
│   │   └── options.css
│   ├── js/                # Background, content, and page scripts
│   │   ├── background.js
│   │   ├── floating-content.js
│   │   ├── embed-rules.js
│   │   └── ...
│   └── icons/             # Icon assets
└── scripts/
    └── generate-icons.mjs # Generates icons in extension/icons/
```

## Tech Stack

- **Manifest V3** — Latest extension specification
- **Service Worker** — Background event-driven script
- **declarativeNetRequest** — Declarative network request modification (User-Agent, security header removal)
- **chrome.sidePanel** — Side panel API
- **chrome.storage** — Local cache and cross-device configuration sync
- **Content Script (MAIN world)** — UA spoofing and cookie handling injected into iframes

## Author

- [Liu Yiran](https://cheng.me/)

## License

GPL
