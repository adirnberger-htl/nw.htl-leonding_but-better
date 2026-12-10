# Privacy Policy — NW Leonding — Modern

**Last updated:** December 10, 2026

NW Leonding — Modern is an open-source browser extension that improves the visual interface and usability of `nw.htl-leonding.ac.at`.

## 1. No Analytics, Tracking, or Developer Backend

- This extension does **not** collect telemetry, analytics, usage statistics, crash reports, or advertising identifiers.
- This extension does **not** operate or communicate with any developer-controlled server.
- All UI styling, frameset enhancement, search indexing, and dark-mode diagram recoloring run 100% locally inside your browser.
- Your HTTP Basic Auth credentials for `nw.htl-leonding.ac.at` are never read, intercepted, stored, or transmitted by this extension.

## 2. Local Storage

The extension stores only your local UI preferences (enabled state, theme mode, reading width, inline PDF preview toggle, preferred AI provider, and sidebar width) using browser-local storage (`storage.local` / `localStorage`). This data never leaves your device.

## 3. Optional User-Initiated "Ask AI" Feature

The extension provides an optional **Ask AI** button in the top navigation bar:

- **Strictly user-initiated:** No page content is ever extracted or transmitted unless you explicitly click **Ask AI** (or pick Claude / Gemini from its menu).
- **What is transmitted:** When you click **Ask AI**, the extension extracts the visible text content, title, and URL of the currently open `nw.htl-leonding.ac.at` page, temporarily stores it in local extension storage (`nwPendingAiPrompt`, automatically cleared immediately after handoff or after 2 minutes), copies it to your clipboard, and opens a new tab to either `https://claude.ai/new` or `https://gemini.google.com/app` to submit the prompt under your own logged-in session.
- **Third-party handling:** Once submitted to Claude or Gemini at your request, that content is governed by Anthropic's or Google's respective privacy policies.

## 4. Contact & Source Code

Full unminified source code is publicly available at:  
https://github.com/adirnberger-htl/nw.htl-leonding_but-better

For privacy questions or issues, open an issue on GitHub:  
https://github.com/adirnberger-htl/nw.htl-leonding_but-better/issues
