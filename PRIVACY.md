# Privacy Policy — NW Leonding — Modern

**Last updated:** December 14, 2026

NW Leonding — Modern is an open-source browser extension that improves the visual interface and usability of `nw.htl-leonding.ac.at`.

## 1. No Analytics, Tracking, or Developer Backend

- This extension does **not** collect telemetry, analytics, usage statistics, crash reports, or advertising identifiers.
- This extension does **not** operate or communicate with any developer-controlled server.
- All UI rendering, navigation tree parsing, search indexing, and dark-mode diagram recoloring run 100% locally inside your browser.
- Your HTTP Basic Auth credentials for `nw.htl-leonding.ac.at` are never read, intercepted, stored, or transmitted by this extension.

## 2. Local Storage

The extension stores only local UI state inside your browser:

- **Preferences (`storage.local` & `localStorage`):** enabled state (Modern/Original mode), theme mode (`system` / `dark` / `light`), and inline PDF preview toggle.
- **Navigation cache (`sessionStorage`):** temporary per-session cache of the `/script/` course navigation tree fetched directly from `nw.htl-leonding.ac.at` so switching topics is instant.

None of this data ever leaves your device.

## 3. Optional User-Initiated "Ask AI" Feature

On actual lecture/content pages, the extension provides an optional **Ask AI** button (never shown on the homepage or directory listings):

- **Strictly user-initiated:** No page content is ever extracted or transmitted unless you explicitly click **Ask AI** (or choose Claude / Gemini).
- **What is transmitted:** When you click **Ask AI**, the extension extracts the visible text content, title, and URL of the currently open `nw.htl-leonding.ac.at` lecture page, temporarily stores it in local extension storage (`nwPendingAiPrompt`, automatically cleared immediately after handoff or after 2 minutes), copies it to your clipboard, and opens a new tab to either `https://claude.ai/new` or `https://gemini.google.com/app` to submit the prompt under your own logged-in session.
- **Third-party handling:** Once submitted to Claude or Gemini at your request, that content is governed by Anthropic's or Google's respective privacy policies.

## 4. Contact & Source Code

Full source code is publicly available at:
https://github.com/adirnberger-htl/nw.htl-leonding_but-better

For privacy questions or issues, open an issue on GitHub:
https://github.com/adirnberger-htl/nw.htl-leonding_but-better/issues
