# What Was Built — NW Leonding Modern Wrapper

A Chrome / Brave / Edge / Firefox **Manifest V3 browser extension** that wraps `https://nw.htl-leonding.ac.at/` in a minimal, modern Linear/Notion-inspired UI while leaving the browser's native HTTP Basic Auth, downloads, and links untouched.

## Files Created

- **`manifest.json`** — MV3 manifest targeting `https://nw.htl-leonding.ac.at/*` and `http://nw.htl-leonding.ac.at/*` with `all_frames: true`, minimal `storage` permission, and Firefox `gecko` settings.
- **`icons/icon.svg`, `icons/icon-48.png`, `icons/icon-128.png`** — Minimal dark zinc + indigo `NW` monogram icons.
- **`src/early.js`** — Runs at `document_start` to read cached preferences synchronously, apply `data-nw-modern` and `data-nw-theme` before paint, and prevent flashes of unstyled legacy HTML (with a 350ms safety reveal fallback).
- **`src/theme.css`** — Complete dark and light design system strictly scoped under `html[data-nw-modern="on"]`, including typography, glassmorphic sticky top bar, resizable frameset shell, sidebar nav styling, data vs. layout tables, file-type badges, directory explorer, command palette, PDF modal, and image lightbox.
- **`src/content.js`** — Adaptive DOM & frameset enhancer:
  - **Frameset upgrade**: converts classic `<frameset>` / `<frame>` layouts into a collapsible, resizable sidebar + main content shell using `<iframe>`s that preserve original `name` attributes so `target="..."` links keep working natively.
  - **Sidebar frame detection**: upgrades nav frames into clean filterable sidebars with active link highlighting.
  - **Legacy HTML cleanup**: strips `bgcolor`, `background`, `<font>` overrides, fixed table widths, inline colors/fonts, and unwraps `<marquee>` / `<blink>`.
  - **Smart tables**: classifies real data tables (horizontally scrollable, bordered, hover rows) vs. layout wrapper tables (borderless).
  - **File badges & inline PDF preview**: adds color-coded badges (`.pdf`, `.zip`, `.pptx`, `.docx`, code, media) plus a quick inline `Preview` modal button beside PDF links.
  - **Apache directory explorer**: auto-detects `Index of /...` directory listings (`<pre>` and `<table>` formats) and renders a sortable, live-filterable file browser.
  - **Command palette (`Ctrl+K` / `⌘K`)**: indexes headings, links, and frameset sidebar navigation for instant keyboard jump.
  - **Auto Table of Contents**: sticky right-side outline with scroll-spy on pages with 3+ headings.
  - **One-click Raw view**: instant toggle back to the unmodified original site from the top bar or toolbar popup.
- **`src/popup/popup.html`, `src/popup/popup.css`, `src/popup/popup.js`** — Toolbar popup to toggle Modern UI on/off, switch theme (`Auto` / `Dark` / `Light`), switch reading width (`Focused` / `Wide`), and toggle inline PDF preview.
- **`test/fixtures/*` & `test/verify.mjs`** — Local classic HTL HTML fixtures (`frameset.html`, `menu.html`, `lecture.html`, `index-dir.html`) and an automated headless Chromium verification script.
- **`README.md`** — Install and usage instructions for Chrome/Brave/Edge and Firefox.

## Issues Caught & Fixed During Verification

1. **Re-enabling from Raw mode**: moved the `chrome.storage.onChanged` listener ahead of the early `if (!prefs.enabled) return` guard in `src/content.js` so switching Modern UI back on from the popup automatically reloads Raw pages.
2. **Detached DOM lookup in Apache directory parser**: `parseApacheEntries` originally queried `document` after body nodes had been moved into an unmounted `<main class="nw-main">`; updated it to query the passed `mainEl` root directly.
3. **Headless test harness deadlock & frameset script parsing**: switched `verify.mjs` from blocking `execFileSync` to async `execFile` so the local fixture HTTP server can serve Chromium concurrently, and injected scripts into `<head>` so HTML5's frameset parser executes them just like MV3 `content_scripts`.

## Verification Results

Ran `node test/verify.mjs` — all 5 checks passed:
- `manifest.json` and all referenced icons/scripts/CSS validated
- JS syntax verified via `node --check`
- Headless Chromium verified static lecture page (legacy cleanup, data/layout table classification, file badges, PDF preview button, ToC)
- Headless Chromium verified Apache directory listing upgrade
- Headless Chromium verified `<frameset>` conversion to modern split shell with preserved `name="menu"` and `name="main"` iframe targets

## How to Load

- **Chrome / Brave / Edge / Chromium**: `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `/home/arthur/WebstormProjects/nw.leonding-but-better`.
- **Firefox**: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → select `manifest.json`.
