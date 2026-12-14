# NW Leonding — Modern

A clean, minimal dark & light browser extension for [`nw.htl-leonding.ac.at`](https://nw.htl-leonding.ac.at/).  
Runs locally in your browser — your login (Basic Auth), downloads, and links stay completely untouched.

---

## Preview

![Dark Mode lecture view with dark-adapted Packet Tracer diagram, styled tables, code copy, and file badges](docs/screenshots/dark-mode.png)

| Light Mode | Original (1-click switch) |
| :---: | :---: |
| ![Light Mode](docs/screenshots/light-mode.png) | ![Original Mode](docs/screenshots/original-mode.png) |

| Directory Explorer | Quick Search (`Ctrl+K` / `⌘K`) |
| :---: | :---: |
| ![Directory Explorer](docs/screenshots/directory-explorer.png) | ![Quick Search](docs/screenshots/quick-search.png) |

---

## Quick Setup (30 seconds)

### 1. Download the latest release

Go to [**GitHub Releases**](https://github.com/adirnberger-htl/nw.htl-leonding_but-better/releases/latest):

- **Chrome / Brave / Edge / Opera / Arc:** Download `nw-leonding-modern-*-chrome.zip` and unzip it.
- **Firefox:** Download `nw-leonding-modern-*-firefox.zip` (or install from Firefox Add-ons once AMO review completes).

### 2. Load into your browser

**Chrome / Brave / Edge / Opera / Arc**
1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`)
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the unzipped folder
4. Open [`https://nw.htl-leonding.ac.at/`](https://nw.htl-leonding.ac.at/) — done!

**Firefox**
- **Recommended (Firefox Add-ons Store):** Install directly from Mozilla Add-ons *(link coming once AMO review completes)* — auto-updates automatically.
- **Manual / Temporary (Developer Mode):**
  1. Open `about:debugging#/runtime/this-firefox`
  2. Click **Load Temporary Add-on…**
  3. Select `nw-leonding-modern-*-firefox.zip` (or `manifest.json` after unzipping)

---

## License & Privacy

- Licensed under the [MIT License](LICENSE).
- See [PRIVACY.md](PRIVACY.md) for privacy details (zero tracking/analytics; everything runs locally).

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

Download the newest ZIP from [**GitHub Releases**](https://github.com/adirnberger-htl/nw.htl-leonding_but-better/releases/latest), replace the unzipped folder contents, and click **Reload** in `chrome://extensions`.

---

## Development (WXT + Vue 3 + TypeScript + Tailwind)

```bash
npm install
npm run dev           # Chrome MV3 dev server (HMR)
npm run dev:firefox   # Firefox MV3 dev server (HMR)
npm run build         # Production Chrome MV3 -> .output/chrome-mv3
npm run build:firefox # Production Firefox MV3 + web-ext lint + AMO zips -> dist/
npm run typecheck     # vue-tsc strict check
npm test              # Vitest unit tests + headless Chromium E2E suite
```
