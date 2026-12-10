(() => {
  'use strict';

  const STORAGE_KEY = '__nw_modern_prefs__';
  const SIDEBAR_WIDTH_KEY = '__nw_sidebar_width__';
  const ABGABEN_URL = 'https://nw.htl-leonding.ac.at/abgaben/index.php';
  const DEFAULTS = {
    enabled: true,
    theme: 'system',
    width: 'default',
    pdfPreview: true,
    aiProvider: 'claude',
  };

  // Prevent double execution
  if (window.__NW_MODERN_LOADED__) return;
  window.__NW_MODERN_LOADED__ = true;

  function isHtmlDocument() {
    const ct = (document.contentType || '').toLowerCase();
    return !ct || ct.includes('html');
  }

  if (!isHtmlDocument()) return;

  // =========================================================================
  // SVG Icons (safe DOM construction via createElementNS — zero innerHTML)
  // =========================================================================
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICON_SPECS = {
    search: {
      size: 14,
      shapes: [
        ['circle', { cx: '11', cy: '11', r: '8' }],
        ['path', { d: 'm21 21-4.3-4.3' }],
      ],
    },
    sun: {
      size: 14,
      shapes: [
        ['circle', { cx: '12', cy: '12', r: '4' }],
        ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }],
      ],
    },
    moon: {
      size: 14,
      shapes: [['path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' }]],
    },
    sidebar: {
      size: 14,
      shapes: [
        ['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }],
        ['path', { d: 'M9 3v18' }],
      ],
    },
    eye: {
      size: 11,
      shapes: [
        ['path', { d: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z' }],
        ['circle', { cx: '12', cy: '12', r: '3' }],
      ],
    },
    folder: {
      size: 15,
      shapes: [
        ['path', { d: 'M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z' }],
      ],
    },
    file: {
      size: 15,
      shapes: [
        ['path', { d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z' }],
        ['path', { d: 'M14 2v4a2 2 0 0 0 2 2h4' }],
      ],
    },
    up: {
      size: 15,
      shapes: [
        ['path', { d: 'm9 14-4-4 4-4' }],
        ['path', { d: 'M5 10h11a4 4 0 1 1 0 8h-1' }],
      ],
    },
    close: {
      size: 14,
      shapes: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
    },
    external: {
      size: 13,
      shapes: [
        ['path', { d: 'M15 3h6v6' }],
        ['path', { d: 'M10 14 21 3' }],
        ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }],
      ],
    },
    upload: {
      size: 14,
      shapes: [
        ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
        ['polyline', { points: '17 8 12 3 7 8' }],
        ['line', { x1: '12', x2: '12', y1: '3', y2: '15' }],
      ],
    },
    copy: {
      size: 12,
      shapes: [
        ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }],
        ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }],
      ],
    },
    check: {
      size: 12,
      strokeWidth: '2.2',
      shapes: [['polyline', { points: '20 6 9 17 4 12' }]],
    },
    sparkle: {
      size: 13,
      shapes: [
        ['path', { d: 'm12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z' }],
      ],
    },
    chevron: {
      size: 11,
      strokeWidth: '2.2',
      shapes: [['path', { d: 'm6 9 6 6 6-6' }]],
    },
  };

  function createIcon(name) {
    const spec = ICON_SPECS[name];
    const svg = document.createElementNS(SVG_NS, 'svg');
    if (!spec) return svg;
    const size = String(spec.size);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', spec.strokeWidth || '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const [tag, attrs] of spec.shapes) {
      const child = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        child.setAttribute(k, v);
      }
      svg.appendChild(child);
    }
    return svg;
  }

  function getPostMessageTargetOrigin() {
    return window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '*';
  }

  function isTrustedMessageOrigin(eventOrigin) {
    const ownOrigin = window.location.origin;
    if (!ownOrigin || ownOrigin === 'null') return eventOrigin === 'null';
    return eventOrigin === ownOrigin;
  }

  function isSafeMediaUrl(url, allowPngDataUrl = false) {
    if (typeof url !== 'string' || !url.trim()) return false;
    if (allowPngDataUrl && url.startsWith('data:image/png;base64,')) return true;
    try {
      const parsed = new URL(url, window.location.href);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined) continue;
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child === null || child === undefined) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  // =========================================================================
  // Preferences Helpers
  // =========================================================================
  function resolveTheme(mode) {
    if (mode === 'dark' || mode === 'light') return mode;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function loadPrefs() {
    return new Promise((resolve) => {
      let fallback = { ...DEFAULTS };
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) fallback = { ...DEFAULTS, ...JSON.parse(raw) };
      } catch {
        // ignore
      }

      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(DEFAULTS, (stored) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(fallback);
            return;
          }
          const merged = { ...DEFAULTS, ...stored };
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
          resolve(merged);
        });
      } else {
        resolve(fallback);
      }
    });
  }

  function savePrefs(partial) {
    return loadPrefs().then((current) => {
      const next = { ...current, ...partial };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        return new Promise((resolve) => {
          chrome.storage.local.set(next, () => resolve(next));
        });
      }
      return next;
    });
  }

  function syncAdaptedImages(resolvedTheme) {
    const isDark = resolvedTheme !== 'light';
    document.querySelectorAll('img[data-nw-orig-src]').forEach((img) => {
      const target = isDark && img.dataset.nwDarkSrc ? img.dataset.nwDarkSrc : img.dataset.nwOrigSrc;
      if (target && img.src !== target) {
        img.src = target;
      }
    });
  }

  function applyThemeAttrs(prefs) {
    const root = document.documentElement;
    if (!prefs.enabled) {
      root.removeAttribute('data-nw-modern');
      root.removeAttribute('data-nw-theme');
      root.removeAttribute('data-nw-width');
      root.removeAttribute('data-nw-role');
      return;
    }
    const resolved = resolveTheme(prefs.theme);
    root.setAttribute('data-nw-modern', 'on');
    root.setAttribute('data-nw-theme', resolved);
    root.setAttribute('data-nw-width', prefs.width === 'wide' ? 'wide' : 'default');
    syncAdaptedImages(resolved);
  }

  // =========================================================================
  // File Type Classification
  // =========================================================================
  const FILE_EXT_MAP = {
    pdf: { label: 'PDF', cls: 'nw-badge-pdf', isPdf: true },
    zip: { label: 'ZIP', cls: 'nw-badge-zip' },
    rar: { label: 'RAR', cls: 'nw-badge-zip' },
    '7z': { label: '7Z', cls: 'nw-badge-zip' },
    tar: { label: 'TAR', cls: 'nw-badge-zip' },
    gz: { label: 'GZ', cls: 'nw-badge-zip' },
    tgz: { label: 'TGZ', cls: 'nw-badge-zip' },
    pptx: { label: 'PPTX', cls: 'nw-badge-doc' },
    ppt: { label: 'PPT', cls: 'nw-badge-doc' },
    odp: { label: 'ODP', cls: 'nw-badge-doc' },
    docx: { label: 'DOCX', cls: 'nw-badge-doc' },
    doc: { label: 'DOC', cls: 'nw-badge-doc' },
    odt: { label: 'ODT', cls: 'nw-badge-doc' },
    xlsx: { label: 'XLSX', cls: 'nw-badge-doc' },
    xls: { label: 'XLS', cls: 'nw-badge-doc' },
    csv: { label: 'CSV', cls: 'nw-badge-doc' },
    java: { label: 'JAVA', cls: 'nw-badge-code' },
    cs: { label: 'C#', cls: 'nw-badge-code' },
    py: { label: 'PY', cls: 'nw-badge-code' },
    c: { label: 'C', cls: 'nw-badge-code' },
    cpp: { label: 'C++', cls: 'nw-badge-code' },
    h: { label: 'H', cls: 'nw-badge-code' },
    js: { label: 'JS', cls: 'nw-badge-code' },
    ts: { label: 'TS', cls: 'nw-badge-code' },
    sql: { label: 'SQL', cls: 'nw-badge-code' },
    sh: { label: 'SH', cls: 'nw-badge-code' },
    xml: { label: 'XML', cls: 'nw-badge-code' },
    json: { label: 'JSON', cls: 'nw-badge-code' },
    txt: { label: 'TXT', cls: 'nw-badge-code' },
    md: { label: 'MD', cls: 'nw-badge-code' },
    png: { label: 'PNG', cls: 'nw-badge-media' },
    jpg: { label: 'JPG', cls: 'nw-badge-media' },
    jpeg: { label: 'JPG', cls: 'nw-badge-media' },
    gif: { label: 'GIF', cls: 'nw-badge-media' },
    svg: { label: 'SVG', cls: 'nw-badge-media' },
    mp4: { label: 'MP4', cls: 'nw-badge-media' },
    webm: { label: 'WEBM', cls: 'nw-badge-media' },
  };

  function getFileMeta(href) {
    if (!href) return null;
    try {
      const url = new URL(href, window.location.href);
      if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'file:') {
        return null;
      }
      const pathname = decodeURIComponent(url.pathname);
      const match = pathname.match(/\.([a-z0-9]{1,5})$/i);
      if (!match) return null;
      const ext = match[1].toLowerCase();
      return FILE_EXT_MAP[ext] || null;
    } catch {
      return null;
    }
  }

  // =========================================================================
  // Modals: PDF Quick Preview & Image Lightbox
  // =========================================================================
  function openPdfPreview(url, title) {
    if (!isSafeMediaUrl(url, false)) return;
    if (window !== window.top) {
      try {
        window.top.postMessage({ type: 'nw:open-pdf', url, title }, getPostMessageTargetOrigin());
        return;
      } catch {
        // fallback to local modal
      }
    }

    closeActiveModal();

    const backdrop = el('div', {
      className: 'nw-modal-backdrop nw-pdf-backdrop',
      'data-nw-modal': 'true',
      onClick: (e) => {
        if (e.target === backdrop) closeActiveModal();
      },
    });

    const openTabLink = el(
      'a',
      {
        className: 'nw-btn',
        href: url,
        target: '_blank',
        rel: 'noopener noreferrer',
      },
      [el('span', {}, [createIcon('external')]), el('span', { textContent: 'Open tab' })]
    );

    const closeBtn = el(
      'button',
      {
        className: 'nw-btn nw-btn-icon nw-modal-close',
        type: 'button',
        'aria-label': 'Close preview',
        onClick: closeActiveModal,
      },
      [createIcon('close')]
    );

    const header = el('div', { className: 'nw-pdf-header' }, [
      el('div', { className: 'nw-pdf-title', textContent: title || url }),
      el('div', { className: 'nw-pdf-actions' }, [openTabLink, closeBtn]),
    ]);

    const iframe = el('iframe', {
      className: 'nw-pdf-frame',
      src: url,
      title: title || 'PDF Preview',
    });

    const dialog = el('div', { className: 'nw-pdf-dialog' }, [header, iframe]);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);
  }

  function openImageLightbox(origSrc, alt, darkSrc = null) {
    if (!isSafeMediaUrl(origSrc, false)) return;
    const safeDarkSrc = isSafeMediaUrl(darkSrc, true) ? darkSrc : null;
    if (window !== window.top) {
      try {
        window.top.postMessage({ type: 'nw:open-img', src: origSrc, alt, darkSrc: safeDarkSrc }, getPostMessageTargetOrigin());
        return;
      } catch {
        // fallback
      }
    }
    closeActiveModal();
    const isCurrentlyDark = document.documentElement.getAttribute('data-nw-theme') !== 'light';
    let showingDark = Boolean(safeDarkSrc && isCurrentlyDark);
    const backdrop = el('div', {
      className: 'nw-modal-backdrop nw-pdf-backdrop',
      'data-nw-modal': 'true',
      onClick: (e) => {
        if (e.target === backdrop) closeActiveModal();
      },
    });
    const img = el('img', {
      className: 'nw-lightbox-img',
      src: showingDark ? safeDarkSrc : origSrc,
      alt: alt || '',
    });
    const actions = [];
    if (safeDarkSrc) {
      const toggleBtn = el('button', {
        type: 'button',
        className: 'nw-btn',
        textContent: showingDark ? 'Original colors' : 'Dark theme colors',
        onClick: (e) => {
          e.stopPropagation();
          showingDark = !showingDark;
          img.src = showingDark ? safeDarkSrc : origSrc;
          toggleBtn.textContent = showingDark ? 'Original colors' : 'Dark theme colors';
        },
      });
      actions.push(toggleBtn);
    }
    actions.push(
      el(
        'button',
        {
          type: 'button',
          className: 'nw-btn nw-btn-icon nw-modal-close',
          'aria-label': 'Close',
          onClick: closeActiveModal,
        },
        [createIcon('close')]
      )
    );
    const wrap = el('div', { className: 'nw-lightbox-wrap' }, [
      el('div', { style: 'display:flex;gap:6px;' }, actions),
      img,
    ]);
    backdrop.appendChild(wrap);
    document.body.appendChild(backdrop);
  }

  function closeActiveModal() {
    document.querySelectorAll('[data-nw-modal="true"]').forEach((m) => m.remove());
  }

  // =========================================================================
  // Command Palette (Ctrl+K / Cmd+K)
  // =========================================================================
  const frameSearchIndex = {
    sidebar: [],
    content: [],
  };

  function collectPageItems(rootEl, sourceLabel) {
    const items = [
      {
        kind: 'link',
        title: 'Abgaben',
        subtitle: 'Shortcut · /abgaben/index.php',
        href: ABGABEN_URL,
        target: '_top',
        source: 'Shortcut',
      },
    ];
    const seen = new Set([`a:${ABGABEN_URL}:Abgaben`]);

    // Headings
    rootEl.querySelectorAll('h1, h2, h3').forEach((h) => {
      const text = (h.textContent || '').trim();
      if (!text || text.length < 2) return;
      if (!h.id) {
        h.id = 'nw-h-' + text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      }
      const key = 'h:' + h.id + ':' + text;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        kind: 'heading',
        title: text,
        subtitle: sourceLabel || 'Section',
        id: h.id,
        source: sourceLabel || 'page',
      });
    });

    // Links
    rootEl.querySelectorAll('a[href]').forEach((a) => {
      if (a.closest('.nw-topbar') || a.closest('.nw-toc')) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('javascript:') || href === '#') return;
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      let absUrl;
      try {
        absUrl = new URL(href, window.location.href).href;
      } catch {
        return;
      }
      const key = 'a:' + absUrl + ':' + text;
      if (seen.has(key)) return;
      seen.add(key);
      const meta = getFileMeta(absUrl);
      items.push({
        kind: 'link',
        title: text,
        subtitle: meta ? meta.label : sourceLabel || new URL(absUrl).pathname.split('/').pop() || '/',
        href: absUrl,
        target: a.getAttribute('target') || '',
        source: sourceLabel || 'page',
      });
    });

    return items;
  }

  function openCommandPalette(getItemsFn, onSelectItem) {
    if (window !== window.top) {
      try {
        window.top.postMessage({ type: 'nw:open-cmd' }, getPostMessageTargetOrigin());
        return;
      } catch {
        // fallback
      }
    }

    closeActiveModal();

    const allItems = getItemsFn();
    let filtered = allItems.slice(0, 60);
    let activeIdx = 0;

    const backdrop = el('div', {
      className: 'nw-modal-backdrop',
      'data-nw-modal': 'true',
      onClick: (e) => {
        if (e.target === backdrop) closeActiveModal();
      },
    });

    const input = el('input', {
      className: 'nw-cmd-input',
      type: 'text',
      placeholder: 'Search pages, files, headings…',
      'aria-label': 'Quick search',
    });

    const resultsEl = el('div', { className: 'nw-cmd-results' });

    function renderResults() {
      resultsEl.replaceChildren();
      if (filtered.length === 0) {
        resultsEl.appendChild(el('div', { className: 'nw-cmd-empty', textContent: 'No matching links or sections.' }));
        return;
      }
      filtered.forEach((item, idx) => {
        const btn = el(
          'button',
          {
            type: 'button',
            className: 'nw-cmd-item' + (idx === activeIdx ? ' nw-selected' : ''),
            onClick: () => {
              closeActiveModal();
              onSelectItem(item);
            },
            onMouseenter: () => {
              activeIdx = idx;
              resultsEl.querySelectorAll('.nw-cmd-item').forEach((n, i) => {
                n.classList.toggle('nw-selected', i === activeIdx);
              });
            },
          },
          [
            el('span', { className: 'nw-cmd-item-title', textContent: item.title }),
            el('span', { className: 'nw-cmd-item-sub', textContent: item.subtitle }),
          ]
        );
        resultsEl.appendChild(btn);
      });
    }

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        filtered = allItems.slice(0, 60);
      } else {
        const terms = q.split(/\s+/);
        filtered = allItems
          .filter((it) => {
            const hay = (it.title + ' ' + it.subtitle + ' ' + (it.href || '')).toLowerCase();
            return terms.every((t) => hay.includes(t));
          })
          .slice(0, 60);
      }
      activeIdx = 0;
      renderResults();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx + 1) % filtered.length;
          renderResults();
          const sel = resultsEl.querySelector('.nw-selected');
          if (sel) sel.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          renderResults();
          const sel = resultsEl.querySelector('.nw-selected');
          if (sel) sel.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[activeIdx]) {
          const picked = filtered[activeIdx];
          closeActiveModal();
          onSelectItem(picked);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeActiveModal();
      }
    });

    const dialog = el('div', { className: 'nw-cmd-dialog' }, [
      el('div', { className: 'nw-cmd-input-wrap' }, [
        el('span', {}, [createIcon('search')]),
        input,
        el('span', { className: 'nw-kbd', textContent: 'ESC' }),
      ]),
      resultsEl,
      el('div', { className: 'nw-cmd-footer' }, [
        el('span', { textContent: `${allItems.length} items indexed` }),
        el('span', { textContent: '↑↓ navigate · ↵ open' }),
      ]),
    ]);

    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);
    renderResults();
    input.focus();
  }

  // =========================================================================
  // Ask AI — Extract Clean Markdown Page Context & Launch Claude / Gemini
  // =========================================================================
  function getActiveContentDoc() {
    const mainIframe = document.querySelector('.nw-shell-main iframe');
    if (mainIframe) {
      try {
        if (mainIframe.contentDocument && mainIframe.contentDocument.body) {
          return mainIframe.contentDocument;
        }
      } catch {
        // fallback to current document
      }
    }
    return document;
  }

  function extractCleanMarkdown(doc) {
    const root = doc.querySelector('.nw-main') || doc.body;
    if (!root) return '';

    const clone = root.cloneNode(true);
    // Strip extension UI chrome so AI only sees real lecture content
    clone
      .querySelectorAll('.nw-home-shortcuts, .nw-copy-btn, .nw-preview-btn, .nw-file-badge, .nw-toc, .nw-dir-search, script, style, noscript')
      .forEach((n) => n.remove());

    const lines = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent.replace(/\s+/g, ' ');
        if (t.trim()) lines.push(t);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName;

      if (/^H[1-6]$/.test(tag)) {
        const level = Number(tag.slice(1));
        const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) lines.push(`\n${'#'.repeat(level)} ${txt}\n`);
        return;
      }
      if (tag === 'PRE') {
        const code = (node.textContent || '').replace(/^\n+|\n+$/g, '');
        if (code.trim()) lines.push(`\n\`\`\`\n${code}\n\`\`\`\n`);
        return;
      }
      if (tag === 'TABLE') {
        const rows = Array.from(node.querySelectorAll('tr'));
        if (rows.length) {
          lines.push('\n');
          rows.forEach((tr, rIdx) => {
            const cells = Array.from(tr.children)
              .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
              .filter((c) => c !== '');
            if (!cells.length) return;
            lines.push(`| ${cells.join(' | ')} |\n`);
            if (rIdx === 0 && tr.querySelector('th')) {
              lines.push(`| ${cells.map(() => '---').join(' | ')} |\n`);
            }
          });
          lines.push('\n');
        }
        return;
      }
      if (tag === 'LI') {
        const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) lines.push(`- ${txt}\n`);
        return;
      }
      if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE') {
        const before = lines.length;
        Array.from(node.childNodes).forEach(walk);
        if (lines.length > before) lines.push('\n');
        return;
      }
      if (tag === 'BR') {
        lines.push('\n');
        return;
      }
      if (tag === 'IMG') {
        const alt = (node.getAttribute('alt') || '').trim();
        if (alt) lines.push(`[Image: ${alt}]`);
        return;
      }
      Array.from(node.childNodes).forEach(walk);
    };

    walk(clone);
    return lines
      .join('')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function buildAiPrompt(maxContentChars = 24000) {
    const doc = getActiveContentDoc();
    const title = (doc.title || doc.querySelector('h1')?.textContent || 'NW Leonding Page').trim();
    let url = window.location.href;
    try {
      if (doc.location && doc.location.href) url = doc.location.href;
    } catch {
      // ignore
    }
    let content = extractCleanMarkdown(doc);
    let truncatedNote = '';
    if (content.length > maxContentChars) {
      content = content.slice(0, maxContentChars).trimEnd() + '\n…[truncated]';
      truncatedNote = '\n(Note: Long page truncated to fit URL; full text is also copied to clipboard.)';
    }
    return [
      'I am studying this HTL Leonding (Netzwerktechnik) page. Read the page context below and confirm briefly in one short sentence that you are ready to answer my questions about it.',
      '',
      `Title: ${title}`,
      `URL: ${url}`,
      '',
      '--- PAGE CONTENT ---',
      content,
      '--- END PAGE CONTENT ---',
      truncatedNote,
    ]
      .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
      .join('\n');
  }

  function storePendingAiPrompt(provider, prompt) {
    const payload = { provider, prompt, ts: Date.now() };
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ nwPendingAiPrompt: payload }, () => resolve());
      });
    }
    return Promise.resolve();
  }

  async function launchAskAi(provider) {
    const fullPrompt = buildAiPrompt(24000);
    copyText(fullPrompt).catch(() => {});

    if (provider === 'claude') {
      await storePendingAiPrompt('claude', fullPrompt);
      window.open('https://claude.ai/new', '_blank', 'noopener,noreferrer');
      showToast('Opening Claude & sending page context…');
      return;
    }

    if (provider === 'gemini') {
      await storePendingAiPrompt('gemini', fullPrompt);
      window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
      showToast('Opening Gemini & sending page context…');
      return;
    }

    showToast('Page context copied to clipboard');
  }

  // =========================================================================
  // Top Bar Component
  // =========================================================================
  function formatCrumbLabel(seg, isLast, pageTitle) {
    if (isLast && pageTitle) {
      const cleaned = pageTitle.replace(/\s+/g, ' ').trim();
      if (cleaned && cleaned.length <= 48) return cleaned;
    }
    return isLast ? seg.replace(/\.(html?|php)$/i, '') : seg;
  }

  function fitBreadcrumbs(nav) {
    if (!nav || !nav.isConnected) return;
    const collapsible = Array.from(nav.querySelectorAll('.nw-crumb-collapsible'));
    const ellipsis = nav.querySelector('.nw-crumb-ellipsis-wrap');

    // Reset all segments visible first to measure natural fit
    collapsible.forEach((node) => node.classList.remove('nw-crumb-hidden'));
    if (ellipsis) ellipsis.classList.add('nw-crumb-hidden');

    if (collapsible.length === 0) return;

    // Collapse oldest ancestor segments whole-word until path fits cleanly
    let hiddenCount = 0;
    while (nav.scrollWidth > nav.clientWidth + 1 && hiddenCount < collapsible.length) {
      collapsible[hiddenCount].classList.add('nw-crumb-hidden');
      hiddenCount++;
      if (ellipsis) ellipsis.classList.remove('nw-crumb-hidden');
    }
  }

  function buildBreadcrumbs(pathname, pageTitle) {
    const nav = el('nav', { className: 'nw-breadcrumbs', 'aria-label': 'Breadcrumb' });
    const decodedPath = decodeURIComponent(pathname || '/');
    const parts = decodedPath.split('/').filter(Boolean);

    if (parts.length === 0) {
      nav.appendChild(
        el('span', { className: 'nw-crumb-item nw-crumb-last' }, [
          el('span', { className: 'nw-crumb-sep', textContent: '/' }),
          el('span', { className: 'nw-crumb nw-crumb-current', textContent: pageTitle || 'Home' }),
        ])
      );
      return nav;
    }

    // Build ellipsis placeholder (hidden unless space gets tight)
    const parentHref = parts.length > 1
      ? '/' + parts.slice(0, -1).map((s) => encodeURIComponent(s)).join('/') + '/'
      : '/';
    const ellipsisWrap = el('span', { className: 'nw-crumb-item nw-crumb-ellipsis-wrap nw-crumb-hidden' }, [
      el('span', { className: 'nw-crumb-sep', textContent: '/' }),
      el('a', {
        className: 'nw-crumb nw-crumb-ellipsis',
        href: parentHref,
        textContent: '…',
        title: decodedPath,
      }),
    ]);
    nav.appendChild(ellipsisWrap);

    let accum = '';
    parts.forEach((seg, i) => {
      accum += '/' + encodeURIComponent(seg);
      const isLast = i === parts.length - 1;
      const label = formatCrumbLabel(seg, isLast, pageTitle);
      const item = el(
        'span',
        { className: 'nw-crumb-item ' + (isLast ? 'nw-crumb-last' : 'nw-crumb-collapsible') },
        [
          el('span', { className: 'nw-crumb-sep', textContent: '/' }),
          isLast
            ? el('span', {
                className: 'nw-crumb nw-crumb-current',
                textContent: label,
                title: decodedPath,
              })
            : el('a', {
                className: 'nw-crumb',
                href: accum + '/',
                textContent: label,
                title: seg,
              }),
        ]
      );
      nav.appendChild(item);
    });
    return nav;
  }

  function createTopBar({ prefs, showSidebarToggle, onToggleSidebar, onOpenSearch, initialPath, initialTitle }) {
    const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

    const searchBtn = el(
      'button',
      {
        className: 'nw-btn nw-btn-search',
        type: 'button',
        title: 'Quick search (Ctrl+K / Cmd+K)',
        onClick: onOpenSearch,
      },
      [
        el('span', { className: 'nw-btn-search-left' }, [
          el('span', {}, [createIcon('search')]),
          el('span', { className: 'nw-btn-search-text', textContent: 'Search…' }),
        ]),
        el('span', { className: 'nw-kbd', textContent: isMac ? '⌘K' : 'Ctrl K' }),
      ]
    );

    const leftItems = [];
    if (showSidebarToggle) {
      leftItems.push(
        el(
          'button',
          {
            className: 'nw-btn nw-btn-icon',
            type: 'button',
            title: 'Toggle sidebar',
            'aria-label': 'Toggle sidebar',
            onClick: onToggleSidebar,
          },
          [createIcon('sidebar')]
        )
      );
    }

    leftItems.push(
      el('a', { className: 'nw-brand', href: '/', title: 'NW HTL Leonding — Home' }, [
        el('span', { className: 'nw-brand-mark' }, ['N', el('span', { textContent: 'W' })]),
        el('span', { textContent: 'Leonding' }),
      ])
    );

    let activeNav = buildBreadcrumbs(initialPath || window.location.pathname, initialTitle || document.title);
    const crumbSlot = el('div', { className: 'nw-crumb-slot' }, [activeNav]);

    const scheduleFit = () => {
      requestAnimationFrame(() => fitBreadcrumbs(activeNav));
    };

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(scheduleFit);
      ro.observe(crumbSlot);
    } else {
      window.addEventListener('resize', scheduleFit);
    }
    scheduleFit();

    const isOnAbgaben = /^\/abgaben(\/|$)/i.test(window.location.pathname || '');
    const abgabenBtn = el(
      'a',
      {
        className: 'nw-btn nw-btn-abgaben' + (isOnAbgaben ? ' nw-active' : ''),
        href: ABGABEN_URL,
        title: 'Zu den Abgaben (/abgaben/index.php)',
      },
      [el('span', { style: 'display:inline-flex;' }, [createIcon('upload')]), el('span', { textContent: 'Abgaben' })]
    );

    let currentAi = prefs.aiProvider === 'gemini' ? 'gemini' : 'claude';
    const aiLabel = () => (currentAi === 'gemini' ? 'Gemini' : 'Claude');

    const aiMenu = el('div', { className: 'nw-ai-menu', hidden: '' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'nw-ai-item',
          onClick: async () => {
            currentAi = 'claude';
            await savePrefs({ aiProvider: 'claude' });
            aiBtn.title = 'One-click: Ask Claude about this page';
            closeAiMenu();
            launchAskAi('claude');
          },
        },
        [
          el('span', { className: 'nw-ai-item-title' }, ['Claude', el('span', { textContent: '↗', style: 'opacity:0.6;' })]),
          el('span', { className: 'nw-ai-item-desc', textContent: 'Auto-sends page context' }),
        ]
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'nw-ai-item',
          onClick: async () => {
            currentAi = 'gemini';
            await savePrefs({ aiProvider: 'gemini' });
            aiBtn.title = 'One-click: Ask Gemini about this page';
            closeAiMenu();
            launchAskAi('gemini');
          },
        },
        [
          el('span', { className: 'nw-ai-item-title' }, ['Gemini', el('span', { textContent: '↗', style: 'opacity:0.6;' })]),
          el('span', { className: 'nw-ai-item-desc', textContent: 'Auto-sends page context' }),
        ]
      ),
    ]);

    const aiBtn = el(
      'button',
      {
        type: 'button',
        className: 'nw-btn nw-btn-ai',
        title: `One-click: Ask ${aiLabel()} about this page`,
        onClick: () => {
          closeAiMenu();
          launchAskAi(currentAi);
        },
      },
      [el('span', { style: 'display:inline-flex;' }, [createIcon('sparkle')]), el('span', { textContent: 'Ask AI' })]
    );

    const aiCaretBtn = el(
      'button',
      {
        type: 'button',
        className: 'nw-btn nw-btn-ai-caret',
        title: 'Choose Claude or Gemini',
        'aria-label': 'Choose AI provider',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        onClick: (e) => {
          e.stopPropagation();
          const willOpen = aiMenu.hasAttribute('hidden');
          if (willOpen) {
            aiMenu.removeAttribute('hidden');
            aiCaretBtn.setAttribute('aria-expanded', 'true');
          } else {
            closeAiMenu();
          }
        },
      },
      [createIcon('chevron')]
    );

    function closeAiMenu() {
      aiMenu.setAttribute('hidden', '');
      aiCaretBtn.setAttribute('aria-expanded', 'false');
    }

    document.addEventListener('click', (e) => {
      if (!aiMenu.hasAttribute('hidden') && !e.target.closest('.nw-ai-wrap')) {
        closeAiMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAiMenu();
    });

    const aiWrap = el('div', { className: 'nw-ai-wrap' }, [aiBtn, aiCaretBtn, aiMenu]);

    const bar = el('header', { className: 'nw-topbar' }, [
      el('div', { className: 'nw-topbar-row1' }, [
        el('div', { className: 'nw-topbar-left' }, leftItems),
        el('div', { className: 'nw-topbar-center' }, [abgabenBtn, aiWrap, searchBtn]),
        el('div', { className: 'nw-topbar-spacer', 'aria-hidden': 'true' }),
      ]),
      el('div', { className: 'nw-topbar-path' }, [crumbSlot]),
    ]);

    return {
      bar,
      updateBreadcrumbs(pathname, title) {
        crumbSlot.replaceChildren();
        activeNav = buildBreadcrumbs(pathname, title);
        crumbSlot.appendChild(activeNav);
        scheduleFit();
      },
      syncThemeIcon(mode) {
        syncModeSwitchTheme(resolveTheme(mode));
      },
    };
  }

  // =========================================================================
  // Legacy HTML Sanitizer
  // =========================================================================
  const LEGACY_ATTRS = [
    'bgcolor',
    'background',
    'text',
    'link',
    'vlink',
    'alink',
    'bordercolor',
    'border',
    'cellpadding',
    'cellspacing',
    'face',
    'color',
    'size',
  ];

  function neutralizeLegacyStylesheets() {
    const sheets = Array.from(document.styleSheets || []);
    for (const sheet of sheets) {
      try {
        const href = sheet.href || '';
        if (href.startsWith('chrome-extension://') || href.startsWith('moz-extension://')) continue;
        const owner = sheet.ownerNode;
        if (owner && owner.hasAttribute && owner.hasAttribute('data-nw-theme-style')) continue;
        if (owner && owner.textContent && owner.textContent.includes('data-nw-modern')) continue;

        // Disable legacy page stylesheets completely in Modern mode so old fixed widths,
        // floats, and colors can never break centering, nav bar rows, or contrast.
        sheet.disabled = true;
      } catch {
        // Ignore inaccessible sheets
      }
    }
  }

  function sanitizeLegacyHtml(root) {
    neutralizeLegacyStylesheets();
    if (document.readyState !== 'complete') {
      window.addEventListener('load', neutralizeLegacyStylesheets, { once: true });
    }
    if (!root) return;
    const nodes = [root, ...root.querySelectorAll('*')];
    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      if (node.closest && node.closest('.nw-topbar, .nw-modal-backdrop, .nw-toc, .nw-dir-header, svg')) continue;

      const tag = node.tagName;
      for (const attr of LEGACY_ATTRS) {
        if (attr === 'size' && (tag === 'INPUT' || tag === 'SELECT')) continue;
        if (attr === 'color' && tag === 'INPUT') continue;
        if (node.hasAttribute(attr)) {
          node.removeAttribute(attr);
        }
      }

      // Remove fixed giant widths on tables/cells/divs that break responsive layout
      if ((tag === 'TABLE' || tag === 'TD' || tag === 'TH' || tag === 'DIV') && node.hasAttribute('width')) {
        node.removeAttribute('width');
      }

      // Strip legacy presentational inline styles while preserving functional layout (e.g. display:none)
      if (node.style && node.getAttribute('style')) {
        node.style.removeProperty('color');
        node.style.removeProperty('background');
        node.style.removeProperty('background-color');
        node.style.removeProperty('background-image');
        node.style.removeProperty('font-family');
        node.style.removeProperty('text-shadow');
        node.style.removeProperty('box-shadow');
        node.style.removeProperty('-webkit-text-fill-color');
        if (tag !== 'IMG' && tag !== 'SVG' && tag !== 'CANVAS') {
          node.style.removeProperty('font-size');
        }
        if (tag === 'TABLE' || tag === 'TD' || tag === 'TH') {
          node.style.removeProperty('width');
          node.style.removeProperty('border');
          node.style.removeProperty('border-color');
        }
      }

      // Unwrap deprecated <marquee> / <blink> into clean span
      if (tag === 'MARQUEE' || tag === 'BLINK') {
        const span = document.createElement('span');
        while (node.firstChild) span.appendChild(node.firstChild);
        if (node.parentNode) node.parentNode.replaceChild(span, node);
      }
    }
  }

  // =========================================================================
  // Smart Tables, Links, Images & Auto Table of Contents
  // =========================================================================
  function isDataTable(table) {
    if (table.querySelector('table')) return false; // nested layout table
    if (table.querySelector('h1, h2')) return false;
    const rows = Array.from(table.rows || []);
    if (rows.length < 2) return false;

    const maxCols = Math.max(...rows.map((r) => r.cells.length), 0);
    if (maxCols < 2) return false;

    if (table.querySelector('thead') || table.querySelector('th')) return true;

    // Heuristic: consistent columns and concise cells
    const denseParagraphCell = Array.from(table.querySelectorAll('td')).some(
      (td) => td.querySelectorAll('p').length >= 3 || (td.textContent || '').trim().length > 450
    );
    if (denseParagraphCell) return false;

    return rows.length >= 3 && maxCols >= 2;
  }

  function enhanceTables(root) {
    const tables = Array.from(root.querySelectorAll('table'));
    for (const table of tables) {
      if (table.closest('.nw-table-wrap') || table.dataset.nwEnhanced) continue;
      table.dataset.nwEnhanced = '1';

      if (isDataTable(table)) {
        table.classList.add('nw-data-table');
        const wrap = el('div', { className: 'nw-table-wrap' });
        if (table.parentNode) {
          table.parentNode.insertBefore(wrap, table);
          wrap.appendChild(table);
        }
      } else {
        table.classList.add('nw-layout-table');
      }
    }
  }

  function isExternalUrl(href) {
    if (!href || href.startsWith('#') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      return false;
    }
    try {
      const url = new URL(href, window.location.href);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      return url.hostname.toLowerCase() !== window.location.hostname.toLowerCase();
    } catch {
      return false;
    }
  }

  function enhanceLinks(root, prefs, isSidebar = false) {
    const links = Array.from(root.querySelectorAll('a[href]'));
    for (const a of links) {
      if (a.dataset.nwLinkEnhanced || a.closest('.nw-topbar, .nw-toc')) continue;
      a.dataset.nwLinkEnhanced = '1';

      const href = a.getAttribute('href');
      const hasText = Boolean(a.textContent.trim());

      // Open all external links in a new tab safely + show clean domain info box
      if (isExternalUrl(href)) {
        a.setAttribute('target', '_blank');
        const relTokens = new Set((a.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
        relTokens.add('noopener');
        relTokens.add('noreferrer');
        a.setAttribute('rel', Array.from(relTokens).join(' '));
        if (hasText && !isSidebar) {
          try {
            const urlObj = new URL(href, window.location.href);
            const domain = urlObj.hostname.replace(/^www\./i, '');
            const hostChip = el('span', {
              className: 'nw-ext-host',
              textContent: `${domain} ↗`,
              title: `Opens ${urlObj.href} in a new tab`,
            });
            a.insertAdjacentElement('afterend', hostChip);
          } catch {
            // ignore
          }
        }
      }

      // Skip file badges on image-only links
      if (!hasText && a.querySelector('img')) continue;

      const meta = getFileMeta(href);
      if (!meta) continue;

      // Avoid duplicating badge if link text already explicitly ends with [PDF]
      const badge = el('span', {
        className: `nw-file-badge ${meta.cls}`,
        textContent: meta.label,
      });

      if (isSidebar) {
        a.appendChild(badge);
      } else {
        a.insertAdjacentElement('afterend', badge);
        if (meta.isPdf && prefs.pdfPreview) {
          const absUrl = new URL(href, window.location.href).href;
          const label = a.textContent.trim() || absUrl.split('/').pop();
          const previewBtn = el(
            'button',
            {
              type: 'button',
              className: 'nw-preview-btn',
              title: 'Quick preview PDF inline',
              onClick: (e) => {
                e.preventDefault();
                e.stopPropagation();
                openPdfPreview(absUrl, label);
              },
            },
            [el('span', {}, [createIcon('eye')]), el('span', { textContent: 'Preview' })]
          );
          badge.insertAdjacentElement('afterend', previewBtn);
        }
      }
    }
  }

  function hslToRgb(h, s, l) {
    if (s === 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return [hue2rgb(h + 1 / 3), hue2rgb(h), hue2rgb(h - 1 / 3)];
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Pixel-accurate dark-mode recoloring:
  // - Neutral white/gray canvas -> dark obsidian (#121216)
  // - Neutral black text/cables -> crisp off-white (#ebebef)
  // - Colored icons (Cisco Packet Tracer blue routers, green/red dots, clouds) -> EXACT true hue & right-side-up 3D shading (zero yellow distortion)
  function buildDarkAdaptedDataUrl(img) {
    const nw = img.naturalWidth || img.width || 0;
    const nh = img.naturalHeight || img.height || 0;
    if (nw <= 4 || nh <= 4) return { kind: 'spacer', dataUrl: null };

    // Quick 24x24 tone check to skip already-dark terminals/photos
    const probeSize = 24;
    const probe = document.createElement('canvas');
    probe.width = probeSize;
    probe.height = probeSize;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    if (!pctx) return { kind: 'color-soft', dataUrl: null };

    pctx.fillStyle = '#ffffff';
    pctx.fillRect(0, 0, probeSize, probeSize);
    pctx.drawImage(img, 0, 0, probeSize, probeSize);
    const pdata = pctx.getImageData(0, 0, probeSize, probeSize).data;

    let borderLum = 0;
    let borderCount = 0;
    let totalLum = 0;
    for (let y = 0; y < probeSize; y++) {
      for (let x = 0; x < probeSize; x++) {
        const idx = (y * probeSize + x) * 4;
        const lum = (0.299 * pdata[idx] + 0.587 * pdata[idx + 1] + 0.114 * pdata[idx + 2]) / 255;
        totalLum += lum;
        if (x === 0 || y === 0 || x === probeSize - 1 || y === probeSize - 1) {
          borderLum += lum;
          borderCount++;
        }
      }
    }
    const avgBorder = borderLum / borderCount;
    const avgTotal = totalLum / (probeSize * probeSize);
    if (avgBorder < 0.46 && avgTotal < 0.5) {
      return { kind: 'dark-native', dataUrl: null };
    }

    // Full-resolution (capped at 2200px) true-HSL dark-mode recolor
    const maxDim = 2200;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const cw = Math.max(1, Math.round(nw * scale));
    const ch = Math.max(1, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { kind: 'color-soft', dataUrl: null };

    // Composite onto white so transparent GIF/PNG diagrams recolor identically
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);

    const imgData = ctx.getImageData(0, 0, cw, ch);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255;
      const g = d[i + 1] / 255;
      const b = d[i + 2] / 255;

      const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const chroma = max - min;
      const l = (max + min) * 0.5;
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;

      // Neutral obsidian target: white -> #121316, black -> #e8e9ef
      const lN = 0.074 + 0.846 * Math.pow(1 - Y, 1.12);
      const nr = lN * 0.98;
      const ng = lN * 0.99;
      const nb = lN * 1.02 > 1 ? 1 : lN * 1.02;

      if (chroma < 0.03) {
        d[i] = Math.round(nr * 255);
        d[i + 1] = Math.round(ng * 255);
        d[i + 2] = Math.round(nb * 255);
        d[i + 3] = 255;
        continue;
      }

      let h = 0;
      if (max === r) h = ((g - b) / chroma + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / chroma + 2) / 6;
      else h = ((r - g) / chroma + 4) / 6;
      const denom = 1 - Math.abs(2 * l - 1);
      const s = denom > 0.0001 ? chroma / denom : 0;

      // Perceived luminance Y separates bright pastel/yellow background zones (Y > 0.72, incl. #ffff00 Y=0.89)
      // from mid-tone icons (Cisco blue routers, green/red dots, orange accents)
      const bgFillWeight = smoothstep(0.72, 0.84, Y);

      // Branch A: Vibrant icons -> preserve exact true hue & right-side-up 3D shading
      let lIcon;
      if (l <= 0.32) {
        lIcon = 0.42 + (l / 0.32) * 0.1;
      } else {
        lIcon = 0.52 + ((Math.min(l, 0.84) - 0.32) / 0.52) * 0.16;
      }
      const sIcon = Math.min(s * 0.9, 0.8);
      const [ir, ig, ib] = hslToRgb(h, sIcon, lIcon);

      // Branch B: Bright pastel / yellow Packet Tracer grouping zones -> sleek dark Linear surfaces
      // Smoothly neutralize yellow/mustard zones (36°-82°) into subtle dark slate-indigo (#1e2232)
      const yellowWeight = smoothstep(0.095, 0.125, h) * (1 - smoothstep(0.2, 0.24, h));
      const lZone = 0.145 + (1 - Math.min(Y, 1)) * 0.22;
      const [zrTrue, zgTrue, zbTrue] = hslToRgb(h, Math.min(s * 0.34, 0.3), lZone);
      const [zrSlate, zgSlate, zbSlate] = hslToRgb(0.635, 0.24, lZone);
      const zr = zrTrue + (zrSlate - zrTrue) * yellowWeight;
      const zg = zgTrue + (zgSlate - zgTrue) * yellowWeight;
      const zb = zbTrue + (zbSlate - zbTrue) * yellowWeight;

      const cr = ir + (zr - ir) * bgFillWeight;
      const cg = ig + (zg - ig) * bgFillWeight;
      const cb = ib + (zb - ib) * bgFillWeight;

      // Smooth blend by chroma so anti-aliased fringes melt into obsidian without halos
      const w = smoothstep(0.05, 0.2, chroma);
      d[i] = Math.round(Math.max(0, Math.min(1, nr + (cr - nr) * w)) * 255);
      d[i + 1] = Math.round(Math.max(0, Math.min(1, ng + (cg - ng) * w)) * 255);
      d[i + 2] = Math.round(Math.max(0, Math.min(1, nb + (cb - nb) * w)) * 255);
      d[i + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
    return { kind: 'recolored', dataUrl: canvas.toDataURL('image/png') };
  }

  function enhanceImages(root) {
    root.querySelectorAll('img').forEach((img) => {
      if (img.dataset.nwImgEnhanced) return;
      img.dataset.nwImgEnhanced = '1';

      const processImg = () => {
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w > 0 && h > 0 && w <= 4 && h <= 4) {
          img.classList.add('nw-spacer-img');
          return;
        }

        const origSrc = img.src;
        let darkSrc = null;

        try {
          const result = buildDarkAdaptedDataUrl(img);
          if (result.kind === 'recolored' && result.dataUrl) {
            darkSrc = result.dataUrl;
            img.dataset.nwOrigSrc = origSrc;
            img.dataset.nwDarkSrc = darkSrc;
            img.classList.add('nw-img-recolored');
            if (document.documentElement.getAttribute('data-nw-theme') !== 'light') {
              img.src = darkSrc;
            }
          } else if (result.kind === 'dark-native') {
            img.classList.add('nw-img-dark-native');
          } else {
            img.classList.add('nw-img-color-soft');
          }
        } catch {
          // Cross-origin canvas read blocked -> safe true-color dimmed frame
          img.classList.add('nw-img-color-soft');
        }

        if (w >= 40 || h >= 40) {
          img.classList.add('nw-diagram-img');
        }
        if (w >= 140) {
          img.classList.add('nw-zoomable');
          img.addEventListener('click', (e) => {
            if (img.closest('a[href]')) return; // don't hijack linked images
            e.preventDefault();
            openImageLightbox(origSrc, img.alt, darkSrc);
          });
        }
      };

      if (img.complete && img.naturalWidth > 0) processImg();
      else img.addEventListener('load', processImg, { once: true });
    });

    // Give standalone content SVG diagrams light backing in dark mode without touching UI icons
    root.querySelectorAll('svg').forEach((svg) => {
      if (svg.closest('.nw-topbar, .nw-btn, .nw-preview-btn, .nw-dir-name, .nw-modal-backdrop, .nw-copy-btn')) return;
      const rect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 0, height: 0 };
      const w = Number(svg.getAttribute('width')) || rect.width || 0;
      const h = Number(svg.getAttribute('height')) || rect.height || 0;
      if (w >= 40 || h >= 40) {
        svg.classList.add('nw-diagram-svg');
      }
    });
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fall through to execCommand fallback
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  let toastTimer = null;
  function showToast(msg) {
    document.querySelectorAll('.nw-toast').forEach((t) => t.remove());
    const toast = el('div', { className: 'nw-toast', textContent: msg });
    document.body.appendChild(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 1400);
  }

  function enhanceCodeBlocks(root) {
    // 1. Block code snippets (<pre>) -> wrapper + Copy button
    Array.from(root.querySelectorAll('pre')).forEach((pre) => {
      if (pre.closest('.nw-code-wrap') || pre.dataset.nwCodeEnhanced) return;
      const rawText = (pre.innerText || pre.textContent || '').replace(/^\n+|\n+$/g, '');
      if (!rawText.trim()) return;
      pre.dataset.nwCodeEnhanced = '1';

      const wrap = el('div', { className: 'nw-code-wrap' });
      const iconSpan = el('span', { style: 'display:inline-flex;' }, [createIcon('copy')]);
      const labelSpan = el('span', { textContent: 'Copy' });
      let resetTimer = null;

      const copyBtn = el(
        'button',
        {
          type: 'button',
          className: 'nw-copy-btn',
          title: 'Copy code snippet',
          'aria-label': 'Copy code snippet',
          onClick: async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const text = (pre.innerText || pre.textContent || '').replace(/^\n+|\n+$/g, '');
            const ok = await copyText(text);
            if (!ok) return;
            copyBtn.classList.add('nw-copied');
            iconSpan.replaceChildren(createIcon('check'));
            labelSpan.textContent = 'Copied';
            clearTimeout(resetTimer);
            resetTimer = setTimeout(() => {
              copyBtn.classList.remove('nw-copied');
              iconSpan.replaceChildren(createIcon('copy'));
              labelSpan.textContent = 'Copy';
            }, 1800);
          },
        },
        [iconSpan, labelSpan]
      );

      if (pre.parentNode) {
        pre.parentNode.insertBefore(wrap, pre);
        wrap.appendChild(copyBtn);
        wrap.appendChild(pre);
      }
    });

    // 2. Inline code snippets (<code>, <tt> outside <pre> and <a>) -> click to copy
    Array.from(root.querySelectorAll('code, tt')).forEach((code) => {
      if (code.closest('pre, a, .nw-topbar, .nw-copy-btn')) return;
      if (code.dataset.nwInlineCopy) return;
      const text = (code.textContent || '').trim();
      if (text.length < 2) return;
      code.dataset.nwInlineCopy = '1';
      code.classList.add('nw-inline-copy');
      code.title = 'Click to copy';

      let resetTimer = null;
      code.addEventListener('click', async (e) => {
        // Don't hijack if user is drag-selecting text
        const sel = window.getSelection && window.getSelection().toString();
        if (sel && sel.length > 0) return;
        e.stopPropagation();
        const ok = await copyText(text);
        if (!ok) return;
        code.classList.add('nw-copied');
        showToast('Copied to clipboard');
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => code.classList.remove('nw-copied'), 900);
      });
    });
  }

  function buildToc(mainEl) {
    const headings = Array.from(mainEl.querySelectorAll('h1, h2, h3')).filter(
      (h) => (h.textContent || '').trim().length > 1
    );
    if (headings.length < 3) return null;

    const minLevel = Math.min(...headings.map((h) => Number(h.tagName.slice(1))));
    const list = el('ul', { className: 'nw-toc-list' });
    const linkById = new Map();

    headings.forEach((h, idx) => {
      const text = h.textContent.trim();
      if (!h.id) {
        const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
        h.id = `nw-sec-${idx}-${slug || 'section'}`;
      }
      const relLevel = Math.min(3, Math.max(1, Number(h.tagName.slice(1)) - minLevel + 1));
      const a = el('a', {
        href: '#' + h.id,
        textContent: text,
        title: text,
      });
      linkById.set(h.id, a);
      list.appendChild(el('li', { className: 'nw-toc-item', 'data-level': relLevel }, [a]));
    });

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((e) => e.isIntersecting);
          if (!visible.length) return;
          const id = visible[0].target.id;
          linkById.forEach((link, key) => {
            link.classList.toggle('nw-toc-active', key === id);
          });
        },
        { rootMargin: '-15% 0px -70% 0px', threshold: 0 }
      );
      headings.forEach((h) => observer.observe(h));
    }

    return el('aside', { className: 'nw-toc', 'aria-label': 'On this page' }, [
      el('div', { className: 'nw-toc-inner' }, [
        el('div', { className: 'nw-toc-title', textContent: 'On this page' }),
        list,
      ]),
    ]);
  }

  // =========================================================================
  // Apache Directory Listing Detector & Upgrader
  // =========================================================================
  function isApacheDirectory() {
    const title = (document.title || '').trim();
    const h1 = document.querySelector('h1');
    const h1Text = h1 ? h1.textContent.trim() : '';
    const looksLikeIndex = /^Index of \//i.test(title) || /^Index of \//i.test(h1Text);
    if (!looksLikeIndex) return false;
    return Boolean(document.querySelector('pre a[href], table a[href]'));
  }

  function parseApacheEntries(root) {
    const entries = [];
    const seen = new Set();

    // Case 1: Table-based FancyIndexing
    const table = root.querySelector('table');
    if (table && table.querySelectorAll('tr').length >= 2) {
      for (const tr of Array.from(table.querySelectorAll('tr'))) {
        const a = tr.querySelector('a[href]');
        if (!a) continue;
        const href = a.getAttribute('href');
        if (!href || href.startsWith('?C=')) continue; // skip Apache sort header links
        const name = a.textContent.trim();
        if (!name || seen.has(href)) continue;
        seen.add(href);

        const cells = Array.from(tr.querySelectorAll('td')).map((c) => c.textContent.trim());
        const isParent = /parent directory/i.test(name) || href === '../';
        const isDir = isParent || href.endsWith('/');
        const date = cells.find((c) => /\d{4}-\d{2}-\d{2}|\d{2}-[A-Za-z]{3}-\d{4}/.test(c)) || '';
        const size = cells.find((c) => /^(\d+(\.\d+)?\s*[KMGT]?|-)$/.test(c) && c !== name) || (isDir ? '—' : '');
        entries.push({ name: isParent ? '.. (Parent Directory)' : name, href, isParent, isDir, date, size });
      }
      if (entries.length > 0) return entries;
    }

    // Case 2: Classic <pre> index listing
    const pre = root.querySelector('pre');
    if (pre) {
      for (const a of Array.from(pre.querySelectorAll('a[href]'))) {
        const href = a.getAttribute('href');
        if (!href || href.startsWith('?C=')) continue;
        const name = a.textContent.trim();
        if (!name || seen.has(href)) continue;
        seen.add(href);

        const isParent = /parent directory/i.test(name) || href === '../';
        const isDir = isParent || href.endsWith('/');
        let date = '';
        let size = isDir ? '—' : '';

        const nextText = a.nextSibling && a.nextSibling.nodeType === Node.TEXT_NODE
          ? a.nextSibling.textContent.split('\n')[0].trim()
          : '';
        if (nextText) {
          const m = nextText.match(/(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}|\d{2}-[A-Za-z]{3}-\d{4}\s+\d{2}:\d{2})\s+([^\s]+)/);
          if (m) {
            date = m[1];
            size = m[2] === '-' ? '—' : m[2];
          }
        }
        entries.push({ name: isParent ? '.. (Parent Directory)' : name, href, isParent, isDir, date, size });
      }
    }

    return entries;
  }

  function renderApacheExplorer(mainEl, prefs) {
    const entries = parseApacheEntries(mainEl);
    if (!entries.length) return false;

    const h1Text = (mainEl.querySelector('h1')?.textContent || document.title || 'Directory').trim();
    entries.sort((a, b) => {
      if (a.isParent !== b.isParent) return a.isParent ? -1 : 1;
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });

    const filterInput = el('input', {
      type: 'search',
      className: 'nw-dir-search',
      placeholder: `Filter ${entries.length} items…`,
      'aria-label': 'Filter directory',
    });

    const listWrap = el('div', { className: 'nw-dir-list' });

    function renderRows(query) {
      listWrap.replaceChildren();
      listWrap.appendChild(
        el('div', { className: 'nw-dir-row nw-dir-head' }, [
          el('span', { textContent: 'Name' }),
          el('span', { className: 'nw-dir-date', textContent: 'Modified' }),
          el('span', { className: 'nw-dir-size', textContent: 'Size' }),
        ])
      );

      const q = (query || '').trim().toLowerCase();
      const visible = q ? entries.filter((e) => e.isParent || e.name.toLowerCase().includes(q)) : entries;

      if (visible.length === 0) {
        listWrap.appendChild(el('div', { className: 'nw-cmd-empty', textContent: 'No files match filter.' }));
        return;
      }

      for (const item of visible) {
        const iconName = item.isParent ? 'up' : item.isDir ? 'folder' : 'file';
        const link = el('a', { href: item.href, textContent: item.name });
        const nameNodes = [
          el(
            'span',
            {
              style: `display:inline-flex;flex-shrink:0;color:${item.isDir ? 'var(--nw-accent)' : 'var(--nw-text-muted)'}`,
            },
            [createIcon(iconName)]
          ),
          link,
        ];

        const meta = !item.isDir ? getFileMeta(item.href) : null;
        if (meta) {
          nameNodes.push(el('span', { className: `nw-file-badge ${meta.cls}`, textContent: meta.label }));
          if (meta.isPdf && prefs.pdfPreview) {
            const absUrl = new URL(item.href, window.location.href).href;
            nameNodes.push(
              el(
                'button',
                {
                  type: 'button',
                  className: 'nw-preview-btn',
                  title: 'Quick preview PDF',
                  onClick: (e) => {
                    e.preventDefault();
                    openPdfPreview(absUrl, item.name);
                  },
                },
                [el('span', {}, [createIcon('eye')]), el('span', { textContent: 'Preview' })]
              )
            );
          }
        }

        listWrap.appendChild(
          el('div', { className: 'nw-dir-row' }, [
            el('div', { className: 'nw-dir-name' }, nameNodes),
            el('div', { className: 'nw-dir-meta nw-dir-date', textContent: item.date || '—' }),
            el('div', { className: 'nw-dir-meta nw-dir-size', textContent: item.size || '—' }),
          ])
        );
      }
    }

    filterInput.addEventListener('input', () => renderRows(filterInput.value));
    renderRows('');

    mainEl.replaceChildren();
    mainEl.appendChild(
      el('div', { className: 'nw-dir-header' }, [
        el('h1', { className: 'nw-dir-title', textContent: h1Text }),
        filterInput,
      ])
    );
    mainEl.appendChild(listWrap);
    return true;
  }

  // =========================================================================
  // Frameset Shell Upgrader (window === window.top && <frameset>)
  // =========================================================================
  function collectFramesetSpec() {
    const frames = Array.from(document.querySelectorAll('frame')).map((f, idx) => {
      const parentSet = f.closest('frameset');
      return {
        index: idx,
        name: f.getAttribute('name') || `nw_frame_${idx}`,
        src: f.getAttribute('src') || 'about:blank',
        rows: parentSet ? parentSet.getAttribute('rows') || '' : '',
        cols: parentSet ? parentSet.getAttribute('cols') || '' : '',
      };
    });

    let topFrame = null;
    let sidebarFrame = null;
    let mainFrame = null;

    for (const f of frames) {
      if (!topFrame && /^(top|head|header|banner|title|oben)$/i.test(f.name)) {
        topFrame = f;
      } else if (!sidebarFrame && /(nav|menu|left|side|toc|inhalt|links|index)/i.test(f.name)) {
        sidebarFrame = f;
      }
    }

    // Heuristic fallback by order if frame names are generic (e.g. frame1, frame2)
    const remaining = frames.filter((f) => f !== topFrame && f !== sidebarFrame);
    if (!sidebarFrame && remaining.length >= 2) {
      // Check if first remaining is a top banner row
      if (remaining.length >= 3 && remaining[0].rows && !remaining[0].cols) {
        topFrame = topFrame || remaining.shift();
      }
      sidebarFrame = remaining.shift();
      mainFrame = remaining.shift();
    } else if (remaining.length >= 1) {
      mainFrame = remaining.shift();
    } else if (!mainFrame && sidebarFrame) {
      mainFrame = sidebarFrame;
      sidebarFrame = null;
    }

    return { topFrame, sidebarFrame, mainFrame };
  }

  function upgradeFrameset(prefs) {
    document.documentElement.setAttribute('data-nw-role', 'shell');
    const { topFrame, sidebarFrame, mainFrame } = collectFramesetSpec();

    // Remove <frameset> and create a real <body>
    document.querySelectorAll('frameset, noframes').forEach((n) => n.remove());
    let body = document.querySelector('body');
    if (!body) {
      body = document.createElement('body');
      document.documentElement.appendChild(body);
    }
    body.replaceChildren();

    let sidebarBox = null;
    let mainIframe = null;
    let sidebarIframe = null;

    const openShellCmd = () => {
      openCommandPalette(
        () => [...frameSearchIndex.content, ...frameSearchIndex.sidebar],
        (item) => {
          if (item.kind === 'heading' && mainIframe && mainIframe.contentWindow) {
            mainIframe.contentWindow.postMessage({ type: 'nw:scroll-to', id: item.id }, getPostMessageTargetOrigin());
          } else if (item.href) {
            if (item.target === '_blank' || isExternalUrl(item.href)) {
              window.open(item.href, '_blank', 'noopener,noreferrer');
            } else if (mainIframe) {
              mainIframe.src = item.href;
            } else {
              window.location.href = item.href;
            }
          }
        }
      );
    };

    const topBar = createTopBar({
      prefs,
      showSidebarToggle: Boolean(sidebarFrame),
      onToggleSidebar: () => {
        if (sidebarBox) sidebarBox.classList.toggle('nw-collapsed');
      },
      onOpenSearch: openShellCmd,
      initialPath: mainFrame ? new URL(mainFrame.src, window.location.href).pathname : window.location.pathname,
      initialTitle: document.title,
    });

    const shellChildren = [topBar.bar];

    if (topFrame) {
      const topIframe = el('iframe', {
        name: topFrame.name,
        src: topFrame.src,
        title: 'Header navigation',
      });
      shellChildren.push(el('div', { className: 'nw-shell-topframe' }, [topIframe]));
    }

    const bodyParts = [];

    if (sidebarFrame) {
      sidebarIframe = el('iframe', {
        name: sidebarFrame.name,
        src: sidebarFrame.src,
        title: 'Sidebar navigation',
      });
      sidebarBox = el('aside', { className: 'nw-shell-sidebar' }, [sidebarIframe]);

      try {
        const savedW = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
        if (savedW >= 200 && savedW <= 440) {
          sidebarBox.style.width = `${savedW}px`;
        }
      } catch {
        // ignore
      }

      const resizer = el('div', { className: 'nw-shell-resizer', title: 'Drag to resize sidebar' });
      resizer.addEventListener('mousedown', (e) => {
        e.preventDefault();
        resizer.classList.add('nw-resizing');
        document.body.style.userSelect = 'none';
        if (sidebarIframe) sidebarIframe.style.pointerEvents = 'none';
        if (mainIframe) mainIframe.style.pointerEvents = 'none';

        const onMove = (ev) => {
          const nextW = Math.min(440, Math.max(200, ev.clientX));
          sidebarBox.style.width = `${nextW}px`;
        };
        const onUp = () => {
          resizer.classList.remove('nw-resizing');
          document.body.style.userSelect = '';
          if (sidebarIframe) sidebarIframe.style.pointerEvents = '';
          if (mainIframe) mainIframe.style.pointerEvents = '';
          try {
            window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(parseInt(sidebarBox.style.width, 10)));
          } catch {
            // ignore
          }
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });

      bodyParts.push(sidebarBox, resizer);
    }

    if (mainFrame) {
      mainIframe = el('iframe', {
        name: mainFrame.name,
        src: mainFrame.src,
        title: 'Main content',
      });
      bodyParts.push(el('main', { className: 'nw-shell-main' }, [mainIframe]));
    }

    shellChildren.push(el('div', { className: 'nw-shell-body' }, bodyParts));
    body.appendChild(el('div', { className: 'nw-shell' }, shellChildren));

    // Listen to child frames for breadcrumbs, search index, Cmd+K, PDF previews
    window.addEventListener('message', (e) => {
      if (!isTrustedMessageOrigin(e.origin)) return;
      const msg = e.data;
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
      if (msg.type === 'nw:frame-info') {
        if (msg.role === 'sidebar') {
          frameSearchIndex.sidebar = msg.items || [];
        } else {
          frameSearchIndex.content = msg.items || [];
          topBar.updateBreadcrumbs(msg.pathname, msg.title);
          if (msg.title) document.title = msg.title;
        }
      } else if (msg.type === 'nw:open-cmd') {
        openShellCmd();
      } else if (msg.type === 'nw:open-pdf') {
        openPdfPreview(msg.url, msg.title);
      } else if (msg.type === 'nw:open-img') {
        openImageLightbox(msg.src, msg.alt, msg.darkSrc);
      }
    });

    bindGlobalShortcuts(openShellCmd);
    return topBar;
  }

  // =========================================================================
  // Sidebar Frame Enhancer
  // =========================================================================
  function isLikelySidebarFrame() {
    if (window === window.top) return false;
    if (/(nav|menu|left|side|toc|inhalt|links)/i.test(window.name || '')) return true;
    const links = document.querySelectorAll('a[href]').length;
    const textLen = (document.body?.textContent || '').trim().length;
    if (window.innerWidth > 0 && window.innerWidth <= 360 && links >= 3) return true;
    if (links >= 6 && textLen < 2500 && !document.querySelector('h1 + p')) return true;
    return false;
  }

  function enhanceSidebarFrame(prefs) {
    document.documentElement.setAttribute('data-nw-role', 'sidebar');
    sanitizeLegacyHtml(document.body);
    enhanceLinks(document.body, prefs, true);

    // Sticky quick filter for sidebar navigation
    const allLinks = Array.from(document.body.querySelectorAll('a[href]'));
    if (allLinks.length >= 5) {
      const filterInput = el('input', {
        type: 'search',
        className: 'nw-sidebar-input',
        placeholder: 'Filter navigation…',
        'aria-label': 'Filter navigation',
      });
      const filterWrap = el('div', { className: 'nw-sidebar-filter' }, [filterInput]);
      document.body.insertBefore(filterWrap, document.body.firstChild);

      filterInput.addEventListener('input', () => {
        const q = filterInput.value.trim().toLowerCase();
        for (const a of allLinks) {
          const item = a.closest('li, p, tr') || a;
          const match = !q || a.textContent.toLowerCase().includes(q);
          item.style.display = match ? '' : 'none';
        }
      });
    }

    // Active link highlighting
    allLinks.forEach((a) => {
      a.addEventListener('click', () => {
        allLinks.forEach((l) => l.classList.remove('nw-nav-active'));
        a.classList.add('nw-nav-active');
      });
    });

    // Report navigation items up to shell
    const items = collectPageItems(document.body, 'Sidebar');
    try {
      window.top.postMessage({ type: 'nw:frame-info', role: 'sidebar', items }, getPostMessageTargetOrigin());
    } catch {
      // ignore
    }

    bindGlobalShortcuts(() => {
      try {
        window.top.postMessage({ type: 'nw:open-cmd' }, getPostMessageTargetOrigin());
      } catch {
        // ignore
      }
    });
  }

  // =========================================================================
  // Standard Page & Main Content Frame Enhancer
  // =========================================================================
  function isHomePath(pathname) {
    const p = (pathname || '/').toLowerCase();
    return p === '/' || p === '/index.html' || p === '/index.htm' || p === '/index.php' || p === '/home.html' || p === '/start.html';
  }

  function buildHomeShortcutsCard() {
    const card = el(
      'a',
      {
        className: 'nw-shortcut-card',
        href: ABGABEN_URL,
        target: '_top',
      },
      [
        el('div', { className: 'nw-shortcut-left' }, [
          el('span', { className: 'nw-shortcut-icon' }, [createIcon('upload')]),
          el('div', {}, [
            el('div', { className: 'nw-shortcut-title', textContent: 'Abgaben' }),
            el('div', { className: 'nw-shortcut-sub', textContent: 'nw.htl-leonding.ac.at/abgaben/index.php' }),
          ]),
        ]),
        el('span', { className: 'nw-shortcut-arrow', textContent: 'Öffnen →' }),
      ]
    );
    return el('div', { className: 'nw-home-shortcuts' }, [card]);
  }

  function enhanceContentDocument(prefs, isChildFrame) {
    const isDir = isApacheDirectory();
    document.documentElement.setAttribute('data-nw-role', isDir ? 'dir' : isChildFrame ? 'frame-content' : 'standalone');

    sanitizeLegacyHtml(document.body);

    // Move existing body children into our structured reading container
    const mainEl = el('main', { className: 'nw-main' });
    const existingNodes = Array.from(document.body.childNodes);
    for (const node of existingNodes) {
      mainEl.appendChild(node);
    }

    if (isDir) {
      renderApacheExplorer(mainEl, prefs);
    } else {
      enhanceTables(mainEl);
      enhanceLinks(mainEl, prefs, false);
      enhanceImages(mainEl);
      enhanceCodeBlocks(mainEl);
      if (isHomePath(window.location.pathname)) {
        mainEl.insertBefore(buildHomeShortcutsCard(), mainEl.firstChild);
      }
    }

    const layout = el('div', { className: 'nw-page-layout' }, [mainEl]);

    let topBar = null;
    const openLocalCmd = () => {
      openCommandPalette(
        () => collectPageItems(mainEl, isDir ? 'Files' : 'Page'),
        (item) => {
          if (item.kind === 'heading') {
            const target = document.getElementById(item.id);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (item.href) {
            if (item.target === '_blank' || isExternalUrl(item.href)) {
              window.open(item.href, '_blank', 'noopener,noreferrer');
            } else {
              window.location.href = item.href;
            }
          }
        }
      );
    };

    if (!isChildFrame) {
      topBar = createTopBar({
        prefs,
        showSidebarToggle: false,
        onOpenSearch: openLocalCmd,
        initialPath: window.location.pathname,
        initialTitle: document.title,
      });
      document.body.appendChild(topBar.bar);
    }

    document.body.appendChild(layout);

    if (isChildFrame) {
      const items = collectPageItems(mainEl, 'Page');
      try {
        window.top.postMessage(
          {
            type: 'nw:frame-info',
            role: 'content',
            pathname: window.location.pathname,
            title: document.title || mainEl.querySelector('h1')?.textContent?.trim() || '',
            items,
          },
          getPostMessageTargetOrigin()
        );
      } catch {
        // ignore
      }

      window.addEventListener('message', (e) => {
        if (!isTrustedMessageOrigin(e.origin)) return;
        if (e.data && e.data.type === 'nw:scroll-to' && e.data.id) {
          const target = document.getElementById(e.data.id);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      bindGlobalShortcuts(() => {
        try {
          window.top.postMessage({ type: 'nw:open-cmd' }, getPostMessageTargetOrigin());
        } catch {
          openLocalCmd();
        }
      });
    } else {
      bindGlobalShortcuts(openLocalCmd);
    }

    return topBar;
  }

  // =========================================================================
  // Keyboard Shortcuts
  // =========================================================================
  function bindGlobalShortcuts(onSearch) {
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onSearch();
      } else if (e.key === 'Escape') {
        closeActiveModal();
      }
    });
  }

  // =========================================================================
  // Uniform Top-Right Mode Switch (exact same pixel position in BOTH modes)
  // =========================================================================
  function isTopRightViewportFrame() {
    if (window === window.top) return true;
    try {
      let win = window;
      const frame = win.frameElement;
      if (!frame) return false;
      const rect = frame.getBoundingClientRect();
      let absTop = rect.top;
      let absRight = rect.right;
      while (win.parent && win.parent !== win.top) {
        win = win.parent;
        const pRect = win.frameElement && win.frameElement.getBoundingClientRect();
        if (pRect) {
          absTop += pRect.top;
          absRight = pRect.left + absRight;
        }
      }
      const topW = window.top.innerWidth;
      return absTop <= 20 && Math.abs(absRight - topW) <= 24;
    } catch {
      return window.innerWidth > 420;
    }
  }

  function syncModeSwitchTheme(resolvedTheme) {
    const host = document.getElementById('nw-mode-switch-host');
    if (!host) return;
    const t = resolvedTheme === 'light' ? 'light' : 'dark';
    host.setAttribute('data-theme', t);
    const shadow = host.shadowRoot;
    const themeBtn = shadow && shadow.querySelector('.nw-theme-btn');
    if (themeBtn) {
      themeBtn.replaceChildren(createIcon(t === 'dark' ? 'sun' : 'moon'));
    }
  }

  function mountModeSwitch({ enabled, theme }) {
    if (!document.body || document.body.tagName !== 'BODY') return;
    if (enabled && window !== window.top) return; // In Modern mode, top window owns topbar slot
    if (!enabled && !isTopRightViewportFrame()) return; // In Original mode, mount in top-right frame only
    if (document.getElementById('nw-mode-switch-host')) return;

    let currentTheme = resolveTheme(theme);
    const host = document.createElement('div');
    host.id = 'nw-mode-switch-host';
    host.setAttribute('data-mode', enabled ? 'modern' : 'original');
    host.setAttribute('data-theme', enabled ? currentTheme : 'dark');
    host.style.cssText = 'all:initial;position:fixed;top:8px;right:16px;z-index:2147483647;';

    const shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    const style = document.createElement('style');
    style.textContent = `
      :host {
        --bg: #121216;
        --bg-hover: #1a1a20;
        --fg: #ededf0;
        --fg-muted: #b4b4be;
        --border: rgba(255, 255, 255, 0.09);
        --border-strong: rgba(255, 255, 255, 0.15);
        --border-hover: rgba(129, 140, 248, 0.45);
        --dot: #818cf8;
        --dot-ring: rgba(129, 140, 248, 0.22);
        --shadow: none;
      }
      :host([data-theme="light"]) {
        --bg: #f7f7f9;
        --bg-hover: #efeff3;
        --fg: #111114;
        --fg-muted: #3f3f46;
        --border: rgba(9, 9, 11, 0.09);
        --border-strong: rgba(9, 9, 11, 0.16);
        --border-hover: rgba(79, 70, 229, 0.35);
        --dot: #4f46e5;
        --dot-ring: rgba(79, 70, 229, 0.16);
        --shadow: none;
      }
      :host([data-mode="original"]) {
        --dot: #71717a;
        --dot-ring: rgba(113, 113, 122, 0.25);
        --shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      }
      .nw-controls-row {
        all: initial;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .nw-theme-btn {
        all: initial;
        box-sizing: border-box;
        width: 30px;
        height: 30px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 6px;
        background: var(--bg);
        color: var(--fg-muted);
        border: 1px solid var(--border);
        box-shadow: var(--shadow);
        cursor: pointer;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .nw-theme-btn:hover {
        background: var(--bg-hover);
        border-color: var(--border-strong);
        color: var(--fg);
      }
      .nw-mode-btn {
        all: initial;
        box-sizing: border-box;
        width: 100px;
        height: 30px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 0 10px;
        border-radius: 999px;
        background: var(--bg);
        color: var(--fg);
        border: 1px solid var(--border-strong);
        box-shadow: var(--shadow);
        font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12.5px;
        font-weight: 550;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .nw-mode-btn:hover {
        background: var(--bg-hover);
        border-color: var(--border-hover);
      }
      .nw-mode-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--dot);
        box-shadow: 0 0 0 2px var(--dot-ring);
        flex-shrink: 0;
      }
    `;

    const row = document.createElement('div');
    row.className = 'nw-controls-row';

    if (enabled) {
      const themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.className = 'nw-theme-btn';
      themeBtn.title = 'Switch light / dark theme';
      themeBtn.setAttribute('aria-label', 'Switch light / dark theme');
      themeBtn.replaceChildren(createIcon(currentTheme === 'dark' ? 'sun' : 'moon'));
      themeBtn.addEventListener('click', async () => {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        themeBtn.replaceChildren(createIcon(currentTheme === 'dark' ? 'sun' : 'moon'));
        const next = await savePrefs({ theme: currentTheme });
        applyThemeAttrs(next);
        syncModeSwitchTheme(currentTheme);
      });
      row.appendChild(themeBtn);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nw-mode-btn';
    btn.title = enabled ? 'Switch to original unmodified page' : 'Switch back to NW Modern UI';
    btn.setAttribute('aria-label', 'Switch UI mode');
    const dot = document.createElement('span');
    dot.className = 'nw-mode-dot';
    const label = document.createElement('span');
    label.textContent = enabled ? 'Modern' : 'Original';
    btn.appendChild(dot);
    btn.appendChild(label);

    btn.addEventListener('click', async () => {
      await savePrefs({ enabled: !enabled });
      try {
        window.top.location.reload();
      } catch {
        window.location.reload();
      }
    });

    row.appendChild(btn);
    shadow.appendChild(style);
    shadow.appendChild(row);
    document.body.appendChild(host);
  }

  // =========================================================================
  // Entrypoint
  // =========================================================================
  async function init() {
    let topBar = null;

    // Always listen for popup changes so re-enabling from Raw mode reloads cleanly
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        loadPrefs().then((next) => {
          if (changes.enabled && changes.enabled.newValue !== changes.enabled.oldValue) {
            if (window === window.top) {
              window.location.reload();
            }
            return;
          }
          if (!next.enabled) return;
          applyThemeAttrs(next);
          if (topBar && topBar.syncThemeIcon) {
            topBar.syncThemeIcon(next.theme);
          }
          if (changes.pdfPreview && changes.pdfPreview.newValue !== changes.pdfPreview.oldValue) {
            if (window === window.top) {
              window.location.reload();
            }
          }
        });
      });
    }

    const prefs = await loadPrefs();
    applyThemeAttrs(prefs);

    if (!prefs.enabled) {
      document.documentElement.setAttribute('data-nw-ready', 'true');
      mountModeSwitch(prefs);
      return;
    }

    try {
      const hasFrameset = Boolean(document.querySelector('frameset'));
      if (hasFrameset && window === window.top) {
        topBar = upgradeFrameset(prefs);
      } else if (isLikelySidebarFrame()) {
        enhanceSidebarFrame(prefs);
      } else {
        topBar = enhanceContentDocument(prefs, window !== window.top);
      }
      mountModeSwitch(prefs);
    } finally {
      document.documentElement.setAttribute('data-nw-ready', 'true');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
