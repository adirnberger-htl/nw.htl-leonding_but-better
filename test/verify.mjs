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

// 1. Manifest & file presence checks
step('Validate manifest.json & referenced assets', () => {
  const manifestPath = path.join(rootDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.content_scripts?.length >= 2);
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

  const filesToCheck = [
    ...Object.values(manifest.icons || {}),
    manifest.action?.default_popup,
    ...Object.values(manifest.action?.default_icon || {}),
    ...manifest.content_scripts.flatMap((cs) => [...(cs.js || []), ...(cs.css || [])]),
  ].filter(Boolean);

  for (const rel of filesToCheck) {
    const full = path.join(rootDir, rel);
    assert.ok(fs.existsSync(full), `Missing asset referenced by manifest: ${rel}`);
  }
});

// 2. JS syntax check & AMO innerHTML safety guard across all scripts
step('Syntax-check JS files & verify zero innerHTML (AMO safety)', () => {
  const jsFiles = [
    'src/early.js',
    'src/content.js',
    'src/ai-bridge.js',
    'src/popup/popup.js',
  ];
  for (const rel of jsFiles) {
    const full = path.join(rootDir, rel);
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    const src = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(src, /\.innerHTML\b/, `Disallowed innerHTML found in ${rel} (breaks AMO linter)`);
  }
});

// 3. Headless Chromium DOM verification against classic HTML fixtures
const fixturesDir = path.join(__dirname, 'fixtures');
const earlyJs = fs.readFileSync(path.join(rootDir, 'src/early.js'), 'utf8');
const contentJs = fs.readFileSync(path.join(rootDir, 'src/content.js'), 'utf8');
const aiBridgeJs = fs.readFileSync(path.join(rootDir, 'src/ai-bridge.js'), 'utf8');
const themeCss = fs.readFileSync(path.join(rootDir, 'src/theme.css'), 'utf8');

function injectExtension(html) {
  // Put scripts in <head> so HTML5 frameset parser executes them (just like MV3 content_scripts).
  const headInject = `<style data-nw-theme-style="1">${themeCss}</style><script>${earlyJs}</script><script>window.addEventListener('DOMContentLoaded', () => {\n${contentJs}\n});</script>`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n${headInject}`);
  }
  return `${headInject}\n${html}`;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
  if (urlObj.pathname === '/mock-ai.html') {
    const bridgePatched = aiBridgeJs.replace("host.includes('claude.ai')", "true");
    const mockHtml = `<!DOCTYPE html><html><head><title>Mock AI</title></head><body>
      <div class="ProseMirror" contenteditable="true" style="width:400px;height:60px;"></div>
      <button aria-label="Send message" id="send-btn" style="width:40px;height:40px;" onclick="document.documentElement.setAttribute('data-sent-text', document.querySelector('.ProseMirror').textContent)">Send</button>
      <script>
        localStorage.setItem('nwPendingAiPrompt', JSON.stringify({ provider: 'claude', prompt: 'Hello OSI context from HTL Leonding', ts: Date.now() }));
      </script>
      <script>${bridgePatched}</script>
    </body></html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(mockHtml);
    return;
  }
  const reqPath = urlObj.pathname.replace(/^\/+/, '') || 'lecture.html';
  const mappedPath = reqPath === 'script/mGrundlagen/routing.html' ? 'lecture.html' : reqPath;
  const filePath = path.join(fixturesDir, mappedPath);
  if (!filePath.startsWith(fixturesDir) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  let html = injectExtension(raw);
  if (urlObj.searchParams.get('darkMode') === '1') {
    const forceDark = `<script>localStorage.setItem('__nw_modern_prefs__', JSON.stringify({ enabled: true, theme: 'dark', width: 'default', pdfPreview: true }));</script>`;
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${forceDark}`);
  }
  if (urlObj.searchParams.get('rawMode') === '1') {
    const forceRaw = `<script>localStorage.setItem('__nw_modern_prefs__', JSON.stringify({ enabled: false, theme: 'system', width: 'default', pdfPreview: true }));</script>`;
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${forceRaw}`);
  }
  if (urlObj.searchParams.get('checkHover') === '1') {
    const probe = `<script>window.addEventListener('load', () => {
      const styleEl = document.getElementById('prof-ugly-css');
      const disabled = Boolean(styleEl && styleEl.sheet && styleEl.sheet.disabled);
      const vw = window.innerWidth;
      const row1 = document.querySelector('.nw-topbar-row1')?.getBoundingClientRect();
      const row2 = document.querySelector('.nw-topbar-path')?.getBoundingClientRect();
      const centerBtns = document.querySelector('.nw-topbar-center')?.getBoundingClientRect();
      const mainRect = document.querySelector('.nw-main')?.getBoundingClientRect();
      const rowsFullWidth = Boolean(row1 && row2 && Math.abs(row1.width - vw) <= 20 && Math.abs(row2.width - row1.width) <= 2);
      const btnsCentered = Boolean(centerBtns && Math.abs((centerBtns.left + centerBtns.right) / 2 - vw / 2) <= 12);
      const mainCentered = Boolean(mainRect && Math.abs((mainRect.left + mainRect.right) / 2 - vw / 2) <= 12);
      document.documentElement.setAttribute('data-nw-hover-clean', String(disabled && rowsFullWidth && btnsCentered && mainCentered));
    });</script>`;
    html = html.replace(/<\/head>/i, `${probe}</head>`);
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'nw-modern-chrome-'));

async function dumpDom(url, extraArgs = []) {
  const { stdout } = await execFileAsync(
    'chromium',
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${tmpProfile}`,
      ...extraArgs,
      '--dump-dom',
      url,
    ],
    {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 10 * 1024 * 1024,
    }
  );
  return stdout;
}

function stripEmbeddedCode(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
}

try {
  await asyncStep('Chromium: static lecture page (cleanup, tables, badges, ToC)', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/lecture.html`));
    assert.match(dom, /data-nw-modern="on"/);
    assert.match(dom, /data-nw-ready="true"/);
    assert.match(dom, /data-nw-role="standalone"/);
    assert.match(dom, /class="nw-topbar"/);
    assert.match(dom, /class="nw-topbar-row1"/, 'Top bar must have primary action row');
    assert.match(dom, /class="nw-topbar-path"/, 'Top bar must have dedicated full-width path row');
    assert.match(dom, /class="nw-topbar-center"/, 'Action buttons must be centered in top bar');
    assert.match(dom, /href="https:\/\/nw\.htl-leonding\.ac\.at\/abgaben\/index\.php"/, 'Top bar must include Abgaben shortcut');
    assert.match(dom, /class="nw-btn nw-btn-ai"/, 'Top bar must include Ask AI button');
    assert.match(dom, /class="nw-ai-menu"/, 'Ask AI menu with Claude and Gemini options must render');
    assert.match(dom, /Claude/, 'Ask AI menu must include Claude');
    assert.match(dom, /Gemini/, 'Ask AI menu must include Gemini');
    assert.match(dom, /id="nw-mode-switch-host"[^>]*data-mode="modern"/, 'Modern mode must mount fixed mode switch pill');
    assert.match(dom, /top:\s*8px;\s*right:\s*16px/, 'Modern mode switch must sit at exact top-right bar slot');
    assert.doesNotMatch(dom, />Raw</, 'Old Raw button must be removed');
    assert.doesNotMatch(dom, /<marquee/i, '<marquee> should be unwrapped');
    assert.doesNotMatch(dom, /bgcolor=/i, 'bgcolor attributes should be stripped');
    assert.match(dom, /class="nw-table-wrap"/, 'Data table should be wrapped');
    assert.match(dom, /nw-data-table/, 'Data table should be classified');
    assert.match(dom, /nw-layout-table/, 'Layout wrapper table should be classified');
    assert.match(dom, /nw-badge-pdf/, 'PDF badge should be added');
    assert.match(dom, /nw-badge-zip/, 'ZIP badge should be added');
    assert.match(dom, /nw-badge-code/, 'JAVA code badge should be added');
    assert.match(dom, /nw-preview-btn/, 'Inline PDF preview button should be added');
    assert.doesNotMatch(dom, /class="nw-toc"/, 'Side ToC must be removed so page is never squished');
    assert.match(dom, /nw-diagram-img/, 'Diagram images should get crisp backing class');
    assert.match(dom, /nw-img-recolored/, 'Light diagrams & Packet Tracer screenshots should be pixel-recolored for dark mode');
    assert.match(dom, /data-nw-dark-src="data:image\/png;base64,/, 'Recolored dark PNG data URL should be cached');
    assert.match(dom, /nw-img-dark-native/, 'Already-dark screenshots should stay un-inverted');
    assert.match(dom, /nw-diagram-svg/, 'Inline SVG diagrams should get crisp backing class');
    assert.match(dom, /fill:#ff0000/, 'Inline SVG diagram colors must not be stripped');
    assert.match(dom, /class="nw-code-wrap"/, 'Code blocks should be wrapped with copy container');
    assert.match(dom, /class="nw-copy-btn"/, 'Code blocks should have Copy button');
    assert.match(dom, /nw-inline-copy/, 'Inline code snippets should be click-to-copy');
    assert.match(dom, /href="https:\/\/de\.wikipedia\.org\/wiki\/OSI-Modell"[^>]*target="_blank"/, 'External links must open in new tab');
    assert.match(dom, /class="nw-ext-host"[^>]*>de\.wikipedia\.org ↗<\/span>/, 'External links must show destination domain info box');
    assert.doesNotMatch(dom, /href="index-dir\.html"[^>]*target="_blank"/, 'Internal links must stay in same tab');
  });

  await asyncStep('Chromium: legacy CSS disabled; both nav rows full-width; buttons & content dead-center', async () => {
    const probeDom = await dumpDom(`${baseUrl}/lecture.html?checkHover=1`, ['--window-size=1280,800']);
    assert.match(probeDom, /data-nw-theme-style="1"/);
    assert.match(probeDom, /data-nw-hover-clean="true"/, 'Legacy CSS must be disabled and nav rows/buttons/content must be geometrically centered');
  });

  await asyncStep('Chromium: Apache directory index explorer', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/index-dir.html`));
    assert.match(dom, /data-nw-role="dir"/);
    assert.match(dom, /class="nw-dir-list"/);
    assert.match(dom, /nw-dir-search/);
    assert.match(dom, /\.\. \(Parent Directory\)/);
    assert.match(dom, /labs\//);
    assert.match(dom, /01_osi_modell\.pdf/);
    assert.match(dom, /nw-badge-pdf/);
    assert.match(dom, /1\.4M/);
  });

  await asyncStep('Chromium: classic <frameset> upgraded to modern split shell', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/frameset.html`));
    assert.match(dom, /data-nw-role="shell"/);
    assert.doesNotMatch(dom, /<frameset/i, '<frameset> should be replaced by modern shell');
    assert.match(dom, /class="nw-shell"/);
    assert.match(dom, /class="nw-shell-sidebar"/);
    assert.match(dom, /<iframe[^>]+name="menu"/, 'Sidebar iframe must preserve target name="menu"');
    assert.match(dom, /<iframe[^>]+name="main"/, 'Main iframe must preserve target name="main"');
  });

  await asyncStep('Chromium: homescreen (/) shows Abgaben shortcut card & top bar link', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/`));
    assert.match(dom, /class="nw-shortcut-card"/, 'Homescreen must show Abgaben shortcut card');
    assert.match(dom, /href="https:\/\/nw\.htl-leonding\.ac\.at\/abgaben\/index\.php"/);
  });

  await asyncStep('Chromium: deep path breadcrumbs auto-collapse without mid-word clipping', async () => {
    const dom = stripEmbeddedCode(
      await dumpDom(`${baseUrl}/script/mGrundlagen/routing.html`, ['--window-size=780,700'])
    );
    assert.match(dom, /class="nw-crumb-slot"/);
    assert.match(dom, /nw-crumb-ellipsis/, 'Ellipsis placeholder should exist for clean collapsing');
    assert.match(dom, /nw-crumb-current/, 'Current segment must stay visible');
  });

  await asyncStep('Chromium: Packet Tracer dark recolor removes yellow ovals & keeps Cisco blue', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/lecture.html?darkMode=1`));
    const ptMatch = dom.match(/alt="Cisco Packet Tracer"[^>]*src="(data:image\/png;base64,[^"]+)"|src="(data:image\/png;base64,[^"]+)"[^>]*alt="Cisco Packet Tracer"/);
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

  await asyncStep('Chromium: ai-bridge auto-fills composer & clicks Send with 1 click', async () => {
    const dom = stripEmbeddedCode(
      await dumpDom(`${baseUrl}/mock-ai.html`, ['--virtual-time-budget=3000'])
    );
    assert.match(dom, /data-sent-text="Hello OSI context from HTL Leonding"/, 'ai-bridge must fill composer and click Send automatically');
  });

  await asyncStep('Chromium: Original mode keeps page untouched and mounts top-right mode switch', async () => {
    const dom = stripEmbeddedCode(await dumpDom(`${baseUrl}/lecture.html?rawMode=1`));
    assert.doesNotMatch(dom, /data-nw-modern="on"/, 'Original mode must not activate modern theme');
    assert.match(dom, /id="nw-mode-switch-host"[^>]*data-mode="original"/, 'Original mode must render same fixed mode switch pill');
    assert.match(dom, /top:\s*8px;\s*right:\s*16px/, 'Mode switch overlay must align with exact top bar position');
  });
} finally {
  server.close();
  fs.rmSync(tmpProfile, { recursive: true, force: true });
}

console.log('\nAll verification checks passed!');
