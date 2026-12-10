(() => {
  'use strict';

  const PENDING_KEY = 'nwPendingAiPrompt';
  const MAX_AGE_MS = 90_000;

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
      'button[aria-label*="Send" i]',
      'button[aria-label*="Senden" i]',
      'button[data-testid="send-button"]',
    ],
    gemini: [
      'button.send-button',
      'button[aria-label*="Send" i]',
      'button[aria-label*="Senden" i]',
      'button[mattooltip*="Send" i]',
      'button[mattooltip*="Senden" i]',
    ],
  };

  function findVisible(selectors) {
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return node;
      }
    }
    return null;
  }

  function waitForComposer(timeoutMs = 15000) {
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

  function fillComposer(el, text) {
    el.focus();

    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, text);
      else el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return (el.value || '').trim().length > 0;
    }

    // Method 1: Synthetic paste (ProseMirror & Quill parse multi-line text natively)
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      });
      el.dispatchEvent(pasteEvent);
    } catch {
      // fall through
    }

    if ((el.textContent || '').trim().length >= Math.min(20, text.length)) {
      return true;
    }

    // Method 2: execCommand('insertText')
    try {
      el.focus();
      document.execCommand('selectAll', false);
      document.execCommand('insertText', false, text);
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    } catch {
      // fall through
    }

    if ((el.textContent || '').trim().length >= Math.min(20, text.length)) {
      return true;
    }

    // Method 3: Paragraph nodes fallback (ProseMirror / Quill compatible DOM)
    el.innerHTML = '';
    for (const line of text.split('\n')) {
      const p = document.createElement('p');
      if (line) p.textContent = line;
      else p.appendChild(document.createElement('br'));
      el.appendChild(p);
    }
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    return (el.textContent || '').trim().length > 0;
  }

  function isButtonEnabled(btn) {
    if (!btn) return false;
    if (btn.disabled) return false;
    if (btn.getAttribute('aria-disabled') === 'true') return false;
    return true;
  }

  function tryAutoSend(composer) {
    let attempts = 0;
    const maxAttempts = 20;
    const timer = setInterval(() => {
      attempts++;
      const hasContent =
        composer.tagName === 'TEXTAREA'
          ? (composer.value || '').trim().length > 0
          : (composer.textContent || '').trim().length > 0;

      if (!hasContent) {
        if (attempts >= maxAttempts) clearInterval(timer);
        return;
      }

      const sendBtn = findVisible(SEND_SELECTORS[provider]);
      if (sendBtn && isButtonEnabled(sendBtn)) {
        clearInterval(timer);
        sendBtn.click();
        return;
      }

      if (attempts >= maxAttempts) {
        clearInterval(timer);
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

  async function run() {
    const pending = await readPendingPrompt();
    if (!pending || pending.provider !== provider || !pending.prompt) return;
    if (!pending.ts || Date.now() - pending.ts > MAX_AGE_MS) {
      clearPendingPrompt();
      return;
    }

    const composer = await waitForComposer();
    if (!composer) return;

    // Consume right once composer is ready (survives auth/route redirects)
    clearPendingPrompt();

    // Tiny settle delay for SPA hydration before inserting
    setTimeout(() => {
      const filled = fillComposer(composer, pending.prompt);
      if (filled) {
        setTimeout(() => tryAutoSend(composer), 320);
      }
    }, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
})();
