(() => {
  'use strict';

  const STORAGE_KEY = '__nw_modern_prefs__';
  const DEFAULTS = {
    enabled: true,
    theme: 'system', // 'system' | 'dark' | 'light'
    width: 'default', // 'default' | 'wide'
    pdfPreview: true,
  };

  function isHtmlDocument() {
    const ct = (document.contentType || '').toLowerCase();
    if (ct && !ct.includes('html')) return false;
    return true;
  }

  function resolveTheme(mode) {
    if (mode === 'dark' || mode === 'light') return mode;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function readCachedPrefs() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function applyRootAttributes(prefs) {
    const root = document.documentElement;
    if (!root || !isHtmlDocument()) return;

    if (!prefs.enabled) {
      root.removeAttribute('data-nw-modern');
      root.removeAttribute('data-nw-theme');
      root.removeAttribute('data-nw-width');
      root.removeAttribute('data-nw-ready');
      return;
    }

    root.setAttribute('data-nw-modern', 'on');
    root.setAttribute('data-nw-theme', resolveTheme(prefs.theme));
    root.setAttribute('data-nw-width', prefs.width === 'wide' ? 'wide' : 'default');
  }

  if (!isHtmlDocument()) return;

  const cached = readCachedPrefs();
  applyRootAttributes(cached);

  // Brief anti-FOUC guard; content.js marks ready="true" once enhanced.
  if (cached.enabled && document.documentElement) {
    document.documentElement.setAttribute('data-nw-ready', 'false');
    setTimeout(() => {
      if (document.documentElement && document.documentElement.getAttribute('data-nw-ready') === 'false') {
        document.documentElement.setAttribute('data-nw-ready', 'true');
      }
    }, 350);
  }

  // Sync authoritative chrome.storage.local prefs into localStorage cache.
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEFAULTS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) return;
      const merged = { ...DEFAULTS, ...stored };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // Ignore storage errors in sandboxed frames
      }
      applyRootAttributes(merged);
    });
  }

  // Live system color-scheme updates when set to 'system'
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      const prefs = readCachedPrefs();
      if (prefs.enabled && prefs.theme === 'system') {
        document.documentElement.setAttribute('data-nw-theme', resolveTheme('system'));
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onSchemeChange);
  }
})();
