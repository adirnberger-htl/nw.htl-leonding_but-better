import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const chromeDir = path.join(rootDir, '.output', 'chrome-mv3');
const firefoxDir = path.join(rootDir, '.output', 'firefox-mv3');

function step(label, fn) {
  process.stdout.write(`• ${label}... `);
  fn();
  console.log('OK');
}

async function asyncStep(label, fn) {
  process.stdout.write(`• ${label}... `);
  await fn();
  console.log('OK');
}

// 1. Validate built Chrome + Firefox manifests & assets
step('Validate compiled Chrome & Firefox MV3 manifests and assets', () => {
  for (const [label, dir] of [
    ['chrome-mv3', chromeDir],
    ['firefox-mv3', firefoxDir],
  ]) {
    const manifestPath = path.join(dir, 'manifest.json');
    assert.ok(fs.existsSync(manifestPath), `Missing built manifest for ${label}. Run build first.`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.manifest_version, 3, `${label} must be MV3`);
    assert.ok(manifest.content_scripts?.length >= 3, `${label} must include early, app, ai-bridge`);

    if (label === 'firefox-mv3') {
      assert.equal(
        manifest.browser_specific_settings?.gecko?.id,
        'nw-leonding-modern@adirnberger-htl.github.io',
        'Permanent AMO gecko.id must be configured'
      );
      assert.ok(
        Array.isArray(manifest.browser_specific_settings?.gecko?.data_collection_permissions?.required) &&
          manifest.browser_specific_settings.gecko.data_collection_permissions.required.length > 0,
        'AMO mandatory data_collection_permissions.required must be declared'
      );
    }

    const filesToCheck = [
      ...Object.values(manifest.icons || {}),
      manifest.action?.default_popup,
      ...Object.values(manifest.action?.default_icon || {}),
      ...manifest.content_scripts.flatMap((cs) => [...(cs.js || []), ...(cs.css || [])]),
    ].filter(Boolean);

    for (const rel of filesToCheck) {
      const full = path.join(dir, rel);
      assert.ok(fs.existsSync(full), `Missing asset in ${label}: ${rel}`);
    }
  }
});

// 2. Authored source safety guard (zero innerHTML / v-html in src/)
step('Verify zero innerHTML / v-html across authored src/', () => {
  function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const p = path.join(dir, d.name);
      return d.isDirectory() ? walk(p) : [p];
    });
  }
  const srcFiles = walk(path.join(rootDir, 'src')).filter((p) => /\.(ts|vue|js)$/.test(p));
  assert.ok(srcFiles.length > 10, 'Expected authored TypeScript/Vue source files in src/');
  for (const full of srcFiles) {
    const content = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(content, /\.innerHTML\b/, `Disallowed innerHTML in ${path.relative(rootDir, full)}`);
    assert.doesNotMatch(content, /\bv-html\b/, `Disallowed v-html in ${path.relative(rootDir, full)}`);
  }
});

// 3. Headless Chromium E2E verification against compiled WXT bundles
const fixturesDir = path.join(__dirname, 'fixtures');
const earlyJs = fs.readFileSync(path.join(chromeDir, 'content-scripts/early.js'), 'utf8');
const appJs = fs.readFileSync(path.join(chromeDir, 'content-scripts/app.js'), 'utf8');
const appCss = fs.readFileSync(path.join(chromeDir, 'content-scripts/app.css'), 'utf8');
const aiBridgeJs = fs.readFileSync(path.join(chromeDir, 'content-scripts/ai-bridge.js'), 'utf8');

function injectCompiledExtension(html, preScript = '') {
  // Shim chrome.runtime.getURL so WXT createShadowRootUi fetches /content-scripts/app.css cleanly
  const runtimeShim = `<script>
    window.chrome = window.chrome || {};
    window.chrome.runtime = Object.assign(window.chrome.runtime || {}, {
      id: 'nw-modern-test',
      getURL: function(p) { return p.startsWith('/') ? p : '/' + p; }
    });
    ${preScript}
  </script>`;
  const scripts = `${runtimeShim}<script>${earlyJs}</script><script>window.addEventListener('DOMContentLoaded', () => {\n${appJs}\n});</script>`;
  // Helper script that snapshots Shadow DOM HTML into a hidden <script type="application/x-nw-shadow"> tag for dump-dom assertions
  const shadowExport = `<script>
    window.addEventListener('load', () => {
      setTimeout(() => {
        const host = document.getElementById('nw-modern-app-host') || document.getElementById('nw-mode-switch-host');
        if (host && host.shadowRoot) {
          const out = document.createElement('div');
          out.id = 'nw-test-shadow-snapshot';
          out.setAttribute('hidden', '');
          out.textContent = host.shadowRoot.innerHTML;
          document.documentElement.appendChild(out);
          document.documentElement.setAttribute('data-nw-test-pathname', window.location.pathname);
        }
      }, 450);
    });
  </script>`;

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${scripts}\n${shadowExport}`);
  }
  return `${scripts}\n${shadowExport}\n${html}`;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', 'http://127.0.0.1');

  if (urlObj.pathname === '/content-scripts/app.css') {
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    res.end(appCss);
    return;
  }

  if (urlObj.pathname === '/mock-ai.html') {
    const bridgePatched = aiBridgeJs.replace(/claude\.ai/g, '127.0.0.1');
    const mockHtml = `<!DOCTYPE html><html><head><title>Mock AI</title></head><body>
      <div class="ProseMirror" contenteditable="true" style="width:400px;height:60px;"></div>
      <button aria-label="Send message" id="send-btn" style="width:40px;height:40px;" onclick="document.documentElement.setAttribute('data-sent-text', document.querySelector('.ProseMirror').textContent)">Send</button>
      <script>
        localStorage.setItem('nwPendingAiPrompt', JSON.stringify({ provider: 'claude', prompt: 'Hello OSI context from HTL Leonding', ts: Date.now() }));
      </script>
      <script>${bridgePatched}</script>
    </body></html>`;
    if (urlObj.searchParams.get('testHomeNav') === '1') {
    const navProbe = `<script>window.addEventListener('load', () => {
      setTimeout(() => {
        const shadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
        const card = shadow?.querySelector('.nw-nav-card[href$="/lecture.html"]');
        if (card) {
          card.click();
          setTimeout(() => {
            const updatedShadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
            const hasOsiText = Boolean(updatedShadow?.textContent?.includes('OSI-Referenzmodell'));
            const hasAskAiAfterNav = Boolean(updatedShadow?.querySelector('.nw-btn-ai'));
            document.documentElement.setAttribute(
              'data-nw-spa-nav-ok',
              JSON.stringify({ clicked: true, hasOsiText, hasAskAiAfterNav, path: window.location.pathname })
            );
          }, 500);
        }
      }, 350);
    });</script>`;
    html = html.replace(/<\/head>/i, `${navProbe}</head>`);
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(mockHtml);
    return;
  }

  // Serve raw fixtures cleanly when fetched via SPA fetch() (Accept header or ?rawFetch=1 or Sec-Fetch-Dest=empty)
  const isApiFetch = req.headers['sec-fetch-dest'] === 'empty';
  // Serve synthetic /script/ directory listing so global nav tree loading & lazy folder expansion are tested end-to-end
  if (urlObj.pathname === '/script/' || urlObj.pathname === '/script') {
    const scriptDirHtml = `<!DOCTYPE HTML><html><head><title>Index of /script</title></head><body>
      <h1>Index of /script</h1><pre>
      <a href="../">Parent Directory</a> -
      <a href="mGrundlagen/">mGrundlagen/</a> 2026-10-12 09:15 -
      <a href="mRouting/">mRouting/</a> 2026-10-15 11:20 -
      <a href="01_osi_modell.pdf">01_osi_modell.pdf</a> 2026-09-20 14:22 1.4M
      </pre></body></html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(isApiFetch ? scriptDirHtml : injectCompiledExtension(scriptDirHtml));
    return;
  }

  if (urlObj.pathname === '/script/mGrundlagen/') {
    const subDirHtml = `<!DOCTYPE HTML><html><head><title>Index of /script/mGrundlagen</title></head><body>
      <h1>Index of /script/mGrundlagen</h1><pre>
      <a href="../">Parent Directory</a> -
      <a href="routing.html">routing.html</a> 2026-10-12 09:15 24K
      </pre></body></html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(isApiFetch ? subDirHtml : injectCompiledExtension(subDirHtml));
    return;
  }

  if (urlObj.pathname === '/script/mRouting/') {
    const routingDirHtml = `<!DOCTYPE HTML><html><head><title>Index of /script/mRouting</title></head><body>
      <h1>Index of /script/mRouting</h1><pre>
      <a href="../">Parent Directory</a> -
      <a href="ospf.html">ospf.html</a> 2026-10-15 11:20 18K
      </pre></body></html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(isApiFetch ? routingDirHtml : injectCompiledExtension(routingDirHtml));
    return;
  }

  const reqPath = urlObj.pathname.replace(/^\/+/, '') || 'home.html';
  const mappedPath =
    reqPath === 'script/mGrundlagen/routing.html' || reqPath === 'script/mRouting/ospf.html'
      ? 'lecture.html'
      : reqPath === 'abgaben/index.php'
        ? 'abgaben-main.html'
        : reqPath;
  const filePath = path.join(fixturesDir, mappedPath);

  if (!filePath.startsWith(fixturesDir) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  if (isApiFetch) {
    if (urlObj.searchParams.get('testHomeNav') === '1') {
    const navProbe = `<script>window.addEventListener('load', () => {
      setTimeout(() => {
        const shadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
        const card = shadow?.querySelector('.nw-nav-card[href$="/lecture.html"]');
        if (card) {
          card.click();
          setTimeout(() => {
            const updatedShadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
            const hasOsiText = Boolean(updatedShadow?.textContent?.includes('OSI-Referenzmodell'));
            const hasAskAiAfterNav = Boolean(updatedShadow?.querySelector('.nw-btn-ai'));
            document.documentElement.setAttribute(
              'data-nw-spa-nav-ok',
              JSON.stringify({ clicked: true, hasOsiText, hasAskAiAfterNav, path: window.location.pathname })
            );
          }, 500);
        }
      }, 350);
    });</script>`;
    html = html.replace(/<\/head>/i, `${navProbe}</head>`);
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(raw);
    return;
  }

  let preScript = '';
  if (urlObj.searchParams.get('darkMode') === '1') {
    preScript = `localStorage.setItem('__nw_modern_prefs__', JSON.stringify({ enabled: true, theme: 'dark', width: 'default', pdfPreview: true }));`;
  } else if (urlObj.searchParams.get('rawMode') === '1') {
    preScript = `localStorage.setItem('__nw_modern_prefs__', JSON.stringify({ enabled: false, theme: 'system', width: 'default', pdfPreview: true }));`;
  }

  let html = injectCompiledExtension(raw, preScript);

  if (urlObj.searchParams.get('checkLayout') === '1') {
    const probe = `<script>window.addEventListener('load', () => {
      setTimeout(() => {
        const styleEl = document.getElementById('prof-ugly-css');
        const disabled = Boolean(styleEl && styleEl.sheet && styleEl.sheet.disabled);
        const shadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
        const vw = window.innerWidth;
        const topbar = shadow?.querySelector('.nw-topbar')?.getBoundingClientRect();
        const mainRect = shadow?.querySelector('.nw-main')?.getBoundingClientRect();
        const mainArea = shadow?.querySelector('.nw-shell-main')?.getBoundingClientRect();
        const headerEl = shadow?.querySelector('.nw-topbar');
        const borderStyle = headerEl ? getComputedStyle(headerEl).borderBottomStyle : '';
        const rootEl = shadow?.querySelector('.nw-root');
        const fontFamily = rootEl ? getComputedStyle(rootEl).fontFamily.toLowerCase() : '';
        const tdEl = shadow?.querySelector('.nw-data-table td');
        const tdColor = tdEl ? getComputedStyle(tdEl).color : '';
        const topbarFullWidth = Boolean(topbar && Math.abs(topbar.width - vw) <= 20);
        const mainCenterTarget = mainArea ? (mainArea.left + mainArea.right) / 2 : vw / 2;
        const mainCentered = Boolean(mainRect && Math.abs((mainRect.left + mainRect.right) / 2 - mainCenterTarget) <= 12);
        const tailwindBorderActive = borderStyle === 'solid';
        const sansFontActive = !fontFamily.includes('times') && (fontFamily.includes('inter') || fontFamily.includes('sans') || fontFamily.includes('roboto') || fontFamily.includes('segoe'));
        const tableTextReadable = Boolean(tdColor && tdColor !== 'rgb(0, 0, 0)');
        document.documentElement.setAttribute(
          'data-nw-layout-clean',
          JSON.stringify({ disabled, topbarFullWidth, mainCentered, tailwindBorderActive, sansFontActive, tableTextReadable })
        );
      }, 450);
    });</script>`;
    html = html.replace(/<\/head>/i, `${probe}</head>`);
  }

  if (urlObj.searchParams.get('testHomeNav') === '1') {
    const navProbe = `<script>window.addEventListener('load', () => {
      setTimeout(() => {
        const shadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
        // 1-click straight into preloaded topic inside open Grundlagen section in the left sidebar!
        const topicLink = shadow?.querySelector('.nw-shell-sidebar a[href$="/script/mGrundlagen/routing.html"]');
        if (topicLink) {
          topicLink.click();
          setTimeout(() => {
            const updatedShadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
            const hasOsiText = Boolean(updatedShadow?.textContent?.includes('OSI-Referenzmodell'));
            const hasAskAiAfterNav = Boolean(updatedShadow?.querySelector('.nw-btn-ai'));
            document.documentElement.setAttribute(
              'data-nw-spa-nav-ok',
              JSON.stringify({ clicked: true, hasOsiText, hasAskAiAfterNav, path: window.location.pathname })
            );
          }, 500);
        }
      }, 450);
    });</script>`;
    html = html.replace(/<\/head>/i, `${navProbe}</head>`);
  }

  if (urlObj.searchParams.get('checkAbgaben') === '1') {
    const abgabenProbe = `<script>window.addEventListener('load', () => {
      setTimeout(() => {
        const shadow = document.getElementById('nw-modern-app-host')?.shadowRoot;
        const input = shadow?.querySelector('.nw-prose-block input[type="text"]');
        const submit = shadow?.querySelector('.nw-prose-block input[type="submit"]');
        const inputStyle = input ? getComputedStyle(input) : null;
        const submitStyle = submit ? getComputedStyle(submit) : null;
        const navCards = shadow ? shadow.querySelectorAll('.nw-nav-card').length : 0;
        const hasAskAi = Boolean(shadow?.querySelector('.nw-btn-ai'));
        const statusOk = Boolean(shadow?.querySelector('[data-nw-status="ok"]'));
        const statusErr = Boolean(shadow?.querySelector('[data-nw-status="err"]'));
        document.documentElement.setAttribute(
          'data-nw-abgaben-check',
          JSON.stringify({
            navCards,
            hasAskAi,
            statusOk,
            statusErr,
            inputBorder:
              inputStyle?.borderTopStyle === 'solid' && parseFloat(inputStyle?.borderTopWidth || '0') >= 1,
            submitStyled: Boolean(submitStyle && submitStyle.backgroundColor !== 'rgba(0, 0, 0, 0)'),
          })
        );
      }, 450);
    });</script>`;
    html = html.replace(/<\/head>/i, `${abgabenProbe}</head>`);
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'nw-modern-vue-chrome-'));

async function dumpDom(url, extraArgs = []) {
  const { stdout } = await execFileAsync(
    'chromium',
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${tmpProfile}`,
      '--virtual-time-budget=2000',
      ...extraArgs,
      '--dump-dom',
      url,
    ],
    {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 15 * 1024 * 1024,
    }
  );
  return stdout;
}

function extractShadowHtml(fullDom) {
  const m = fullDom.match(/<div id="nw-test-shadow-snapshot" hidden="">([\s\S]*?)<\/div>/);
  if (!m) return '';
  return m[1]
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
}

try {
  await asyncStep('Chromium: Vue Shadow DOM lecture view (cleanup, tables, badges, code copy, diagrams)', async () => {
    const dom = await dumpDom(`${baseUrl}/lecture.html`);
    const shadow = extractShadowHtml(dom);
    assert.ok(shadow.length > 500, 'Vue Shadow DOM app must mount');
    assert.match(dom, /data-nw-modern="on"/);
    assert.match(dom, /data-nw-ready="true"/);
    assert.match(dom, /data-nw-role="standalone"/);
    assert.match(shadow, /class="nw-topbar/);
    assert.match(shadow, /href="https:\/\/nw\.htl-leonding\.ac\.at\/abgaben\/index\.php"/);
    assert.match(shadow, /nw-btn-ai/);
    assert.match(shadow, /Ask Claude/);
    assert.match(shadow, /Ask Gemini/);
    assert.doesNotMatch(shadow, /Explain with Claude/, 'Legacy duplicate Explain with Claude button must be removed');
    const topbarHtml = shadow.match(/<header[^>]*class="nw-topbar[\s\S]*?<\/header>/)?.[0] || '';
    assert.ok(topbarHtml.length > 0, 'Top bar markup must exist');
    assert.doesNotMatch(topbarHtml, /nw-btn-ai/, 'Ask AI must NOT be duplicated in the top bar');
    assert.equal(
      (shadow.match(/nw-btn-ai/g) || []).length,
      1,
      'Ask AI button must appear exactly once on content pages'
    );
    assert.doesNotMatch(shadow, /\bmin read\b/i, 'Reading-time fluff must be removed');
    assert.doesNotMatch(shadow, /\b\d+\s+sections\b/i, 'Section-count fluff must be removed');
    assert.doesNotMatch(shadow, /<marquee/i, '<marquee> should be unwrapped');
    assert.doesNotMatch(shadow, /bgcolor=/i, 'bgcolor attributes should be stripped');
    assert.match(shadow, /nw-table-wrap/);
    assert.match(shadow, /nw-data-table/);
    assert.match(shadow, /nw-layout-table/);
    assert.match(shadow, /nw-badge-pdf/);
    assert.match(shadow, /nw-badge-zip/);
    assert.match(shadow, /nw-badge-code/);
    assert.match(shadow, /nw-preview-btn/);
    assert.match(shadow, /nw-diagram-img/);
    assert.match(shadow, /nw-img-recolored/);
    assert.match(shadow, /data-nw-dark-src="data:image\/png;base64,/);
    assert.match(shadow, /nw-img-dark-native/);
    assert.match(shadow, /nw-diagram-svg/);
    assert.match(shadow, /fill:#ff0000/);
    assert.match(shadow, /nw-code-wrap/);
    assert.match(shadow, /nw-copy-btn/);
    assert.match(shadow, /nw-inline-copy/);
    assert.match(shadow, /href="https:\/\/de\.wikipedia\.org\/wiki\/OSI-Modell"[^>]*target="_blank"/);
    assert.match(shadow, /class="nw-ext-host"[^>]*>de\.wikipedia\.org ↗<\/span>/);
  });

  await asyncStep('Chromium: Tailwind v4 Shadow DOM borders, sans-serif font, & table contrast active', async () => {
    const dom = await dumpDom(`${baseUrl}/lecture.html?checkLayout=1`, ['--window-size=1280,800']);
    const match = dom.match(/data-nw-layout-clean="([^"]+)"/);
    assert.ok(match, 'Layout probe attribute missing');
    const parsed = JSON.parse(match[1].replace(/&quot;/g, '"'));
    assert.deepEqual(parsed, {
      disabled: true,
      topbarFullWidth: true,
      mainCentered: true,
      tailwindBorderActive: true,
      sansFontActive: true,
      tableTextReadable: true,
    });
  });

  await asyncStep('Chromium: Vue Apache directory shows downloadable files only (no duplicate folder nav, no Ask AI)', async () => {
    const dom = await dumpDom(`${baseUrl}/index-dir.html`);
    const shadow = extractShadowHtml(dom);
    assert.match(dom, /data-nw-role="dir"/);
    assert.doesNotMatch(shadow, /nw-btn-ai/, 'Ask AI must NOT appear on directory listings');
    assert.match(shadow, /nw-dir-list/);
    assert.match(shadow, /nw-dir-search/);
    assert.doesNotMatch(shadow, /\.\. \(Parent Directory\)/, 'Duplicate Parent Directory nav link removed');
    assert.match(shadow, /01_osi_modell\.pdf/);
    assert.match(shadow, /nw-badge-pdf/);
    assert.match(shadow, /1\.4M/);
  });

  await asyncStep('Chromium: classic <frameset> upgraded to live-fetched Vue SPA shell (zero iframes)', async () => {
    const dom = await dumpDom(`${baseUrl}/frameset.html`);
    const shadow = extractShadowHtml(dom);
    assert.match(dom, /data-nw-role="shell"/);
    assert.doesNotMatch(dom, /<frameset/i, '<frameset> should be replaced by Vue app');
    assert.doesNotMatch(shadow, /<iframe/i, 'Vue shell should render fetched frames natively without iframes');
    assert.match(shadow, /nw-shell-sidebar/);
    assert.match(shadow, /01 OSI Modell/, 'Sidebar menu fetched live from menu.html');
    assert.match(shadow, /02 TCP\/IP/, 'Sidebar menu items rendered');
    assert.match(shadow, /OSI-Referenzmodell/, 'Main lecture content fetched live from lecture.html');
  });

  await asyncStep('Chromium: homescreen (/) has 1-click preloaded sidebar nav, zero duplicate internal cards, zero Ask AI', async () => {
    const dom = await dumpDom(`${baseUrl}/`);
    const shadow = extractShadowHtml(dom);
    assert.match(dom, /data-nw-role="portal"/);
    assert.match(shadow, /nw-portal-view/);
    assert.match(shadow, /nw-repo-card/, 'Homepage must include project overview & GitHub repo card');
    assert.match(shadow, /href="https:\/\/github\.com\/adirnberger-htl\/nw\.htl-leonding_but-better"/, 'Homepage must link to GitHub repository');
    assert.match(shadow, /nw-shortcut-card/);
    assert.match(shadow, /href="https:\/\/nw\.htl-leonding\.ac\.at\/abgaben\/index\.php"/);
    assert.match(shadow, /nw-shell-sidebar/, 'Global /script/ nav sidebar must load on homepage');
    assert.match(shadow, /Grundlagen/, 'Module name mGrundlagen cleaned to Grundlagen in open sidebar section');
    assert.match(shadow, /aria-expanded="true"[^>]*>[\s\S]*?Grundlagen/, 'Grundlagen must start expanded on startup');
    assert.match(shadow, /aria-expanded="false"[^>]*>[\s\S]*?Routing/, 'Non-Grundlagen sections must start collapsed on startup');
    assert.match(shadow, /routing/, 'Level-2 topic routing preloaded and visible in 1 click inside Grundlagen');
    assert.doesNotMatch(shadow, /nw-script-modules/, 'No duplicate module cards in main area');
    assert.doesNotMatch(shadow, /nw-btn-ai/, 'Ask AI must NOT appear on homepage');
    assert.doesNotMatch(shadow, /Explain with Claude/, 'Explain with Claude must NOT appear on homepage');

    // Click preloaded topic directly in the left sidebar -> 1-click SPA load + Ask AI appears!
    const navDom = await dumpDom(`${baseUrl}/?testHomeNav=1`, ['--virtual-time-budget=3000']);
    const navMatch = navDom.match(/data-nw-spa-nav-ok="([^"]+)"/);
    assert.ok(navMatch, 'Sidebar 1-click topic navigation probe failed to fire');
    const navResult = JSON.parse(navMatch[1].replace(/&quot;/g, '"'));
    assert.deepEqual(navResult, {
      clicked: true,
      hasOsiText: true,
      hasAskAiAfterNav: true,
      path: '/script/mGrundlagen/routing.html',
    });
  });

  await asyncStep('Chromium: deep path shows clean non-clickable location trail in top bar', async () => {
    const dom = await dumpDom(`${baseUrl}/script/mGrundlagen/routing.html`, ['--window-size=1280,800']);
    const shadow = extractShadowHtml(dom);
    assert.match(shadow, /nw-crumb-slot/);
    assert.match(shadow, /nw-crumb-current/);
  });

  await asyncStep('Chromium: Packet Tracer dark recolor removes yellow ovals & preserves Cisco blue', async () => {
    const dom = await dumpDom(`${baseUrl}/lecture.html?darkMode=1`);
    const shadow = extractShadowHtml(dom);
    const ptMatch = shadow.match(
      /alt="Cisco Packet Tracer"[^>]*src="(data:image\/png;base64,[^"]+)"|src="(data:image\/png;base64,[^"]+)"[^>]*alt="Cisco Packet Tracer"/
    );
    assert.ok(ptMatch, 'Packet Tracer img must be swapped to dark PNG in dark mode');
    const dataUrl = ptMatch[1] || ptMatch[2];
    const b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const pyCheck = execFileSync(
      'python3',
      [
        '-c',
        `import sys, base64, io
from PIL import Image
img = Image.open(io.BytesIO(base64.b64decode(sys.stdin.read()))).convert('RGB')
canvas_px = img.getpixel((5, 5))
oval_px = img.getpixel((95, 40))
box_px = img.getpixel((195, 40))
blue_px = img.getpixel((45, 38))
assert max(canvas_px) < 40, f"Canvas not dark: {canvas_px}"
assert max(oval_px) < 75 and oval_px[2] >= oval_px[0], f"Yellow oval still yellow: {oval_px}"
assert max(box_px) < 75 and box_px[2] >= box_px[0], f"Yellow box still yellow: {box_px}"
assert blue_px[2] > blue_px[0] + 60, f"Cisco blue lost blue hue: {blue_px}"
`,
      ],
      { input: b64, encoding: 'utf8' }
    );
    assert.equal(pyCheck, '');
  });

  await asyncStep('Chromium: ai-bridge auto-fills composer & clicks Send', async () => {
    const dom = await dumpDom(`${baseUrl}/mock-ai.html`, ['--virtual-time-budget=3000']);
    assert.match(
      dom,
      /data-sent-text="Hello OSI context from HTL Leonding"/,
      'ai-bridge must fill composer and click Send automatically'
    );
  });

  await asyncStep('Chromium: /abgaben/index.php?act=main renders styled forms, PHP nav links, status pills, zero Ask AI', async () => {
    const dom = await dumpDom(`${baseUrl}/abgaben/index.php?act=main&checkAbgaben=1`, ['--window-size=1280,800']);
    const match = dom.match(/data-nw-abgaben-check="([^"]+)"/);
    assert.ok(match, 'Abgaben layout probe attribute missing');
    const parsed = JSON.parse(match[1].replace(/&quot;/g, '"'));
    assert.deepEqual(parsed, {
      navCards: 4,
      hasAskAi: false,
      statusOk: true,
      statusErr: true,
      inputBorder: true,
      submitStyled: true,
    });
  });

  await asyncStep('Chromium: /script/ and /script/mRouting/ open matching folder and select its top file', async () => {
    const scriptRootDom = await dumpDom(`${baseUrl}/script/`, ['--virtual-time-budget=3000']);
    const scriptRootShadow = extractShadowHtml(scriptRootDom);
    assert.match(
      scriptRootDom,
      /data-nw-test-pathname="\/script\/mGrundlagen\/routing\.html"/,
      '/script/ must open very top file in Grundlagen'
    );
    assert.match(scriptRootShadow, /OSI-Referenzmodell/, 'Top lecture content must be displayed');
    assert.match(scriptRootShadow, /aria-expanded="true"[^>]*>[\s\S]*?Grundlagen/, '/script/ should keep Grundlagen open');
    assert.match(scriptRootShadow, /aria-current="page"[^>]*>[\s\S]*?routing/, 'Top file routing must be highlighted active');

    const routingDom = await dumpDom(`${baseUrl}/script/mRouting/`, ['--virtual-time-budget=3000']);
    const routingShadow = extractShadowHtml(routingDom);
    assert.match(
      routingDom,
      /data-nw-test-pathname="\/script\/mRouting\/ospf\.html"/,
      '/script/mRouting/ must open very top file in Routing'
    );
    assert.match(routingShadow, /OSI-Referenzmodell/, 'Top Routing lecture content must be displayed');
    assert.match(routingShadow, /aria-expanded="true"[^>]*>[\s\S]*?Routing/, '/script/mRouting/ must open Routing folder');
    assert.match(routingShadow, /aria-expanded="false"[^>]*>[\s\S]*?Grundlagen/, '/script/mRouting/ must keep Grundlagen collapsed');
    assert.match(routingShadow, /aria-current="page"[^>]*>[\s\S]*?ospf/, 'Top file ospf must be highlighted active');
  });

  await asyncStep('Chromium: Original mode keeps page untouched & mounts top-right Vue ModeSwitch', async () => {
    const dom = await dumpDom(`${baseUrl}/lecture.html?rawMode=1`);
    const shadow = extractShadowHtml(dom);
    const domWithoutScripts = dom
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '');
    assert.doesNotMatch(domWithoutScripts, /data-nw-modern="on"/, 'Original mode must not activate modern theme');
    assert.match(domWithoutScripts, /id="nw-mode-switch-host"[^>]*data-mode="original"/);
    assert.match(domWithoutScripts, /top:\s*8px;\s*right:\s*16px/);
    assert.match(shadow, />\s*Modern\s*</);
    assert.match(shadow, />\s*Original\s*</);
  });
} finally {
  server.close();
  fs.rmSync(tmpProfile, { recursive: true, force: true });
}

console.log('\nAll verification checks passed!');
