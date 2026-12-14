# NW Leonding — Modern

A local-only **Vue 3 + WXT** browser extension (Manifest V3) that wraps [`nw.htl-leonding.ac.at`](https://nw.htl-leonding.ac.at/) in a clean, open editorial interface.

Runs 100% locally inside your browser — your HTTP Basic Auth login, downloads, and original site content stay completely untouched, and you can switch back to the unmodified page anytime with one click.

---

## Preview

![Dark Mode lecture view with unified course sidebar, scroll-spy On this page rail, verbatim Cisco IOS code block, and dark-adapted Packet Tracer diagram](docs/screenshots/dark-mode.png)

| Warm Caramel Light Mode | Homepage Overview |
| :---: | :---: |
| ![Warm Caramel Light Mode](docs/screenshots/light-mode.png) | ![Homepage Overview](docs/screenshots/home-portal.png) |

| Quick Search (`Ctrl+K` / `⌘K`) | Directory Explorer |
| :---: | :---: |
| ![Quick Search](docs/screenshots/quick-search.png) | ![Directory Explorer](docs/screenshots/directory-explorer.png) |

| Original Mode (1-click switch) |
| :---: |
| ![Original Mode](docs/screenshots/original-mode.png) |

---

## Features

- **Unified Course Sidebar** — Automatically loads the `/script/` navigation tree (preloaded two levels deep) on every page, including the homepage. Uses a single-open accordion (`Grundlagen` open on startup), live tree filter, and acts as the single internal navigator while keeping external links and file downloads active.
- **Open Editorial Layout & Themes** — Clean, full-width reading canvas with **Dark Mode**, a warm **Caramel Light Mode**, and **Auto** (follows system preference via the extension popup).
- **Scroll-Spy "On this page" Rail** — Borderless right-hand table of contents on lecture pages with a sliding active-section indicator.
- **Verbatim Code & Concept Blocks** — Preserves original `<pre>` formatting, indentation, and ASCII diagram alignment verbatim, with a one-click **Copy** button.
- **Contextual Ask AI (Claude & Gemini)** — Shown only on actual lecture content pages (never on the homepage, portal pages, or directory listings). Extracts clean page Markdown and opens Claude or Gemini with the context preloaded, or copies the page Markdown to your clipboard.
- **Quick Search (`Ctrl+K` / `⌘K`)** — Jump straight to any heading, module, topic, or file.
- **Dark-Mode Diagrams & Lightbox** — Adapts white-background screenshots and Packet Tracer diagrams for dark mode without distorting Cisco colors, with click-to-zoom lightbox support.
- **Directory Explorer & Inline PDF Preview** — Turns Apache directory listings into a clean file browser with type badges, external-link indicators, and an inline PDF preview modal (toggleable in the popup).
- **Legacy Link Repair** — Automatically fixes malformed legacy URLs (such as `Kaser/Abgaben/Zum Login` resolving to `http://index.php/`) and preserves direct access to `/abgaben/index.php`.
- **Modern / Original Switch** — Toggle between the wrapped interface and the unmodified `nw.htl-leonding.ac.at` page anytime from the top bar or extension popup.

---

## Quick Setup

### 1. Download the latest release

Download the package for your browser from [**GitHub Releases**](https://github.com/adirnberger-htl/nw.htl-leonding_but-better/releases/latest):

- **Chrome / Brave / Edge / Opera / Arc:** `nw-leonding-modern-*-chrome.zip` (unzip after downloading)
- **Firefox (140+ / Android 142+):** `nw-leonding-modern-*-firefox.zip`

### 2. Load into your browser

**Chrome / Brave / Edge / Opera / Arc**
1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`)
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select the unzipped folder
4. Open [`https://nw.htl-leonding.ac.at/`](https://nw.htl-leonding.ac.at/)

**Firefox**
- **Firefox Add-ons (AMO):** Install directly from Mozilla Add-ons *(once AMO review completes)* for automatic updates.
- **Temporary / Developer Mode:**
  1. Open `about:debugging#/runtime/this-firefox`
  2. Click **Load Temporary Add-on…**
  3. Select `nw-leonding-modern-*-firefox.zip` (or `manifest.json` after unzipping)

### Updating

Download the newest ZIP from [**GitHub Releases**](https://github.com/adirnberger-htl/nw.htl-leonding_but-better/releases/latest), replace the contents of your unpacked folder, and click **Reload** in `chrome://extensions`.

---

## Architecture

- **Stack:** [WXT](https://wxt.dev/) (Manifest V3), Vue 3, TypeScript, Tailwind CSS v4, `@lucide/vue`
- **Isolation:** Mounts inside a Shadow DOM UI root so legacy HTML4 / Quirks Mode styles never leak into the wrapper, while keeping a clean escape hatch for Original Mode.
- **Local SPA Fetching:** Fetches course pages and `/script/` menus directly from `nw.htl-leonding.ac.at` using your browser's existing session and Basic Auth — no backend, proxy, or external API required.

```text
src/
├── entrypoints/
│   ├── early.content.ts       # Pre-paint anti-FOUC & theme bootstrap
│   ├── app.content/           # Main Shadow DOM Vue 3 wrapper mount
│   ├── ai-bridge.content.ts   # Optional Ask AI handoff on claude.ai / gemini.google.com
│   └── popup/                 # Extension toolbar popup (enable, theme, PDF preview)
├── components/                # AppShell, TopBar, SidebarNav, LectureView, PortalView,
│                              # DirectoryExplorer, CommandPalette, CodeBlockCard, modals
├── lib/
│   ├── parsers/               # Lecture, frameset, and Apache directory HTML parsers
│   ├── siteTree.ts            # Global /script/ tree loader & session cache
│   ├── fetcher.ts             # Same-origin document fetcher & page classifier
│   ├── fileMeta.ts            # File type metadata & legacy URL repair
│   ├── imageAdapt.ts          # Dark-mode diagram color adaptation
│   ├── ai.ts                  # Clean Markdown extraction & Ask AI launcher
│   ├── prefs.ts               # Cross-browser preferences sync
│   └── extStorage.ts          # Chrome / Firefox storage wrapper
└── styles/app.css             # Theme tokens (dark + caramel light) & Tailwind CSS v4
```

---

## Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev           # Chrome MV3 dev server with HMR
npm run dev:firefox   # Firefox MV3 dev server with HMR
npm run build         # Production Chrome MV3 build -> .output/chrome-mv3
npm run build:firefox # Production Firefox MV3 build + web-ext lint + AMO ZIPs -> dist/
npm run lint:firefox  # Lint Firefox MV3 bundle with web-ext
npm run zip           # Package Chrome MV3 ZIP -> .output/
npm run typecheck     # Strict vue-tsc check
npm test              # Vitest unit tests + headless Chromium E2E suite
```

### Automated Releases

Pushing a version tag matching `v*` (for example `v2.0.1`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which runs typechecking and unit tests, builds the Chrome MV3, Firefox MV3, and AMO source ZIPs, and publishes them to GitHub Releases automatically.

---

## Privacy & License

- **Privacy:** Zero analytics, telemetry, or developer servers. See [PRIVACY.md](PRIVACY.md) for full details (including the opt-in Ask AI behavior).
- **License:** [MIT](LICENSE)
