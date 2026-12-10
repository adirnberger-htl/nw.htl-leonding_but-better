# NW Leonding — Modern

Browser extension (Chrome / Brave / Edge / Firefox MV3) that wraps `https://nw.htl-leonding.ac.at/` in a clean, minimal Linear/Notion-inspired interface — while keeping native HTTP Basic Auth, downloads, and links untouched.

## Features

- **Dark & Light Mode** (`Auto` / `Dark` / `Light`) with zero flash of unstyled legacy HTML
- **Uniform Top-Right Controls**: instant Light/Dark toggle + locked **Modern UI / Original** pill in the exact same top-right position in both modes
- **Ask AI (Claude & Gemini)**: extracts clean Markdown context from the current page and auto-fills & sends it into a new Claude or Gemini chat (also copies to clipboard as backup)
- **Abgaben Shortcut**: 1-click access to `/abgaben/index.php` from the top bar, homescreen card, and `Ctrl+K` / `⌘K`
- **Smart Dark-Mode Diagrams & Packet Tracer Images**: pixel-accurate true-HSL dark recoloring turns white canvases dark obsidian and neutralizes harsh yellow grouping ovals while preserving authentic Cisco blue icons & green/red status dots
- **One-Click Code Copy**: `Copy` button on `<pre>` code blocks and click-to-copy on inline `<code>` snippets
- **Frameset Upgrade & Apache Directory Explorer**: turns classic `<frameset>` pages into a resizable sidebar + content shell and upgrades `Index of /...` folders into a live-filterable file explorer
- **File Badges, Inline PDF Preview & `Ctrl+K` / `⌘K` Search**: instant search across headings, links, and sidebar items, plus quick inline PDF previews

## Install (30 seconds)

Clone this repository (or click **Code → Download ZIP** and unzip it):

```bash
git clone https://github.com/adirnberger-htl/nw.leonding-but-better.git
```

### Chrome / Brave / Edge / Chromium
1. Open `chrome://extensions` and enable **Developer mode** (top right)
2. Click **Load unpacked** and select the `nw.leonding-but-better` folder
3. Open `https://nw.htl-leonding.ac.at/`

### Firefox
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…** and select `manifest.json` inside `nw.leonding-but-better`

## Verify locally

```bash
node test/verify.mjs
```
