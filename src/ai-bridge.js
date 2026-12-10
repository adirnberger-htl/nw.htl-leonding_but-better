(() => {
  'use strict';

  const PENDING_KEY = 'nwPendingAiPrompt';
  const MAX_AGE_MS = 120_000;

  const host = window.location.hostname;
  const provider = host.includes('claude.ai')
    ? 'claude'
    : host.includes('gemini.google.com')
      ? 'gemini'
      : null;

  if (!provider) return;

  const COMPOSER_SELECTORS = {
    claude: [
      'div.ProseMirror[contenteditable="true"]',
      '[data-testid="chat-input"][contenteditable="true"]',
      'fieldset [contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
    ],
    gemini: [
      'rich-textarea .ql-editor[contenteditable="true"]',
      '.ql-editor[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'rich-textarea [contenteditable="true"]',
      'textarea',
    ],
  };

  const SEND_SELECTORS = {
    claude: [
      'button[aria-label="Send message" i]',
      'button[aria-label*="Send" i]',
      'button[aria-label*="Senden" i]',
      'button[data-testid="send-button"]',
      'fieldset button[type="button"]:last-of-type',
    ],
    gemini: [
      'button.send-button',
      '.send-button-container button',
      'button[aria-label*="Send" i]',
      'button[aria-label*="Senden" i]',
      'button[mattooltip*="Send" i]',
      'button[mattooltip*="Senden" i]',
    ],
  };

  function showStatusPill(text, tone = 'info', autoHideMs = 0) {
    let pill = document.getElementById('nw-ai-bridge-status');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'nw-ai-bridge-status';
      pill.style.cssText =
        'position:fixed;bottom:18px;right:18px;z-index:2147483647;padding:8px 13px;border-radius:999px;' +
        'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:12.5px;' +
        'font-weight:500;display:inline-flex;align-items:center;gap:8px;box-shadow:0 8px 28px rgba(0,0,0,0.38);' +
        'background:#121216;color:#ededf0;border:1px solid rgba(255,255,255,0.14);transition:opacity 0.2s ease;';
      (document.body || document.documentElement).appendChild(pill);
    }
    const dotColor = tone === 'ok' ? '#34d399' : tone === 'warn' ? '#fbbf24' : '#818cf8';
    const dot = document.createElement('span');
    dot.style.width = '7px';
    dot.style.height = '7px';
    dot.style.borderRadius = '50%';
    dot.style.background = dotColor;
    dot.style.flexShrink = '0';
    const label = document.createElement('span');
    label.textContent = text;
    pill.replaceChildren(dot, label);
    pill.style.opacity = '1';

    if (pill._hideTimer) clearTimeout(pill._hideTimer);
    if (autoHideMs > 0) {
      pill._hideTimer = setTimeout(() => {
        pill.style.opacity = '0';
        setTimeout(() => pill.remove(), 220);
      }, autoHideMs);
    }
  }

  function findVisible(selectors) {
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) return node;
      }
    }
    return null;
  }

  function waitForComposer(timeoutMs = 18000) {
    return new Promise((resolve) => {
      const existing = findVisible(COMPOSER_SELECTORS[provider]);
      if (existing) {
        resolve(existing);
        return;
      }

      let done = false;
      const finish = (node) => {
        if (done) return;
        done = true;
        observer.disconnect();
        clearInterval(interval);
        clearTimeout(timer);
        resolve(node);
      };

      const check = () => {
        const found = findVisible(COMPOSER_SELECTORS[provider]);
        if (found) finish(found);
      };

      const observer = new MutationObserver(check);
      observer.observe(document.documentElement, { childList: true, subtree: true });
      const interval = setInterval(check, 200);
      const timer = setTimeout(() => finish(null), timeoutMs);
    });
  }

  function getComposerText(el) {
    if (!el) return '';
    return el.tagName === 'TEXTAREA' || el.tagName === 'INPUT'
      ? (el.value || '').trim()
      : (el.textContent || '').trim();
  }

  function placeCaretInside(el) {
    try {
      el.focus();
      const sel = window.getSelection();
      if (!sel) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch {
      // ignore
    }
  }

  function fillComposer(el, text) {
    el.focus();

    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, text);
      else el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return getComposerText(el).length > 0;
    }

    // Remove Quill's blank marker if present (Gemini rich-textarea)
    el.classList.remove('ql-blank');

    // Method 1: Place real Selection inside composer + execCommand('insertText')
    // Works reliably on both ProseMirror (Claude) and Quill (Gemini)
    try {
      placeCaretInside(el);
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const r = document.createRange();
        r.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(r);
      }
      document.execCommand('insertText', false, text);
    } catch {
      // fall through
    }

    if (getComposerText(el).length >= Math.min(20, text.length)) {
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      return true;
    }

    // Method 2: Synthetic ClipboardEvent paste with caret inside el
    try {
      placeCaretInside(el);
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
    } catch {
      // fall through
    }

    if (getComposerText(el).length >= Math.min(20, text.length)) {
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
      return true;
    }

    // Method 3: Direct ProseMirror / Quill paragraph DOM insertion
    el.replaceChildren();
    for (const line of text.split('\n')) {
      const p = document.createElement('p');
      if (line) p.textContent = line;
      else p.appendChild(document.createElement('br'));
      el.appendChild(p);
    }
    el.classList.remove('ql-blank');
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return getComposerText(el).length > 0;
  }

  function isButtonEnabled(btn) {
    if (!btn) return false;
    if (btn.disabled) return false;
    if (btn.getAttribute('aria-disabled') === 'true') return false;
    if (btn.classList.contains('disabled')) return false;
    return true;
  }

  function tryAutoSend(composer) {
    let attempts = 0;
    const maxAttempts = 25;
    const timer = setInterval(() => {
      attempts++;
      const activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || composer;
      if (getComposerText(activeComposer).length === 0) {
        // Already submitted or cleared
        clearInterval(timer);
        return;
      }

      const sendBtn = findVisible(SEND_SELECTORS[provider]);
      if (sendBtn && isButtonEnabled(sendBtn)) {
        clearInterval(timer);
        sendBtn.click();
        showStatusPill('NW · Context sent ✓', 'ok', 2600);
        return;
      }

      if (attempts >= maxAttempts) {
        clearInterval(timer);
        // Final fallback: dispatch Enter on focused composer
        activeComposer.focus();
        activeComposer.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })
        );
        showStatusPill('NW · Context ready — press Enter', 'ok', 4000);
      }
    }, 180);
  }

  function readPendingPrompt() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(PENDING_KEY, (data) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(data ? data[PENDING_KEY] : null);
        });
      } else {
        try {
          const raw = window.localStorage.getItem(PENDING_KEY);
          resolve(raw ? JSON.parse(raw) : null);
        } catch {
          resolve(null);
        }
      }
    });
  }

  function clearPendingPrompt() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.remove(PENDING_KEY);
    } else {
      try {
        window.localStorage.removeItem(PENDING_KEY);
      } catch {
        // ignore
      }
    }
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function run() {
    const pending = await readPendingPrompt();
    if (!pending || pending.provider !== provider || !pending.prompt) return;
    if (!pending.ts || Date.now() - pending.ts > MAX_AGE_MS) {
      clearPendingPrompt();
      return;
    }

    showStatusPill('NW · Loading page context…', 'info');

    const composer = await waitForComposer();
    if (!composer) {
      showStatusPill('NW · Press Ctrl+V to paste context', 'warn', 6000);
      return;
    }

    // Wait briefly for SPA hydration to finish before injecting
    await sleep(450);

    let activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || composer;
    let filled = fillComposer(activeComposer, pending.prompt);

    // Guard against React/Angular hydration wiping the composer right after initial mount
    await sleep(450);
    activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || activeComposer;
    if (getComposerText(activeComposer).length < Math.min(20, pending.prompt.length)) {
      filled = fillComposer(activeComposer, pending.prompt);
      await sleep(250);
    }

    if (filled && getComposerText(activeComposer).length > 0) {
      clearPendingPrompt();
      tryAutoSend(activeComposer);
    } else {
      clearPendingPrompt();
      showStatusPill('NW · Press Ctrl+V to paste context', 'warn', 6000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
})();
