# NW Leonding — Modern

A clean, minimal dark & light browser extension for [`nw.htl-leonding.ac.at`](https://nw.htl-leonding.ac.at/).  
Runs locally in your browser — your login (Basic Auth), downloads, and links stay completely untouched.

---

## Quick Setup (30 seconds)

The **`release`** branch contains only the clean extension files (no tests or dev clutter).

### 1. Get the `release` branch

**Option A — Clone with git (recommended for easy updates):**
```bash
git clone -b release --single-branch https://github.com/adirnberger-htl/nw.htl-leonding_but-better.git nw-leonding-modern
```

**Option B — Download ZIP:**  
Download [**`release.zip`**](https://github.com/adirnberger-htl/nw.htl-leonding_but-better/archive/refs/heads/release.zip) and unzip it.

### 2. Load into your browser (Developer Mode)

**Chrome / Brave / Edge / Opera / Arc**
1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`)
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the `nw-leonding-modern` folder *(or the unzipped `nw.htl-leonding_but-better-release` folder)*
4. Open [`https://nw.htl-leonding.ac.at/`](https://nw.htl-leonding.ac.at/) — done!

**Firefox**
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Select `manifest.json` inside the folder

---

## Highlights

- **Dark & Light Mode** — instant toggle in the top right (or `Auto` in the extension popup)
- **Modern / Original Switch** — jump back to the unmodified page anytime with one click
- **Ask AI (Claude & Gemini)** — 1-click button opens a new chat with full page context already loaded
- **Abgaben Shortcut** — quick link to `/abgaben/index.php` in the top bar & homescreen
- **Dark-Mode Diagrams & Packet Tracer** — adapts white-background screenshots & diagrams cleanly to dark mode without distorting Cisco colors
- **One-Click Code Copy** — `Copy` button on code blocks + click-to-copy on inline commands
- **Quick Search (`Ctrl+K` / `⌘K`)** — jump to any heading, file, or page instantly
- **Smart Links & Previews** — external links open in a new tab with domain badges; PDFs get an inline `Preview` modal

---

## Updating

If you cloned the `release` branch:
```bash
cd nw-leonding-modern
git pull
```
Then open `chrome://extensions` and click the **Reload** icon on **NW Leonding — Modern**.

*(If you downloaded the ZIP, re-download `release.zip`, replace the folder contents, and click **Reload**.)*
