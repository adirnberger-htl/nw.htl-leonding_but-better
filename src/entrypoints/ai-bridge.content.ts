import { storageGet, storageRemove } from '@/lib/extStorage';

type BridgeProvider = 'claude' | 'gemini';

interface PendingPrompt {
  provider: BridgeProvider;
  prompt: string;
  ts: number;
}

const PENDING_KEY = 'nwPendingAiPrompt';
const MAX_AGE_MS = 120_000;

const COMPOSER_SELECTORS: Record<BridgeProvider, string[]> = {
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

const SEND_SELECTORS: Record<BridgeProvider, string[]> = {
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

let hideTimer: number | null = null;

function showStatusPill(text: string, tone: 'info' | 'ok' | 'warn' = 'info', autoHideMs = 0): void {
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

  if (hideTimer) window.clearTimeout(hideTimer);
  if (autoHideMs > 0) {
    hideTimer = window.setTimeout(() => {
      if (!pill) return;
      pill.style.opacity = '0';
      window.setTimeout(() => pill?.remove(), 220);
    }, autoHideMs);
  }
}

function findVisible(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const nodes = document.querySelectorAll<HTMLElement>(sel);
    for (const node of Array.from(nodes)) {
      const rect = node.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) return node;
    }
  }
  return null;
}

function waitForComposer(provider: BridgeProvider, timeoutMs = 18000): Promise<HTMLElement | null> {
  return new Promise((resolve) => {
    const existing = findVisible(COMPOSER_SELECTORS[provider]);
    if (existing) {
      resolve(existing);
      return;
    }

    let done = false;
    const finish = (node: HTMLElement | null) => {
      if (done) return;
      done = true;
      observer.disconnect();
      window.clearInterval(interval);
      window.clearTimeout(timer);
      resolve(node);
    };

    const check = () => {
      const found = findVisible(COMPOSER_SELECTORS[provider]);
      if (found) finish(found);
    };

    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const interval = window.setInterval(check, 200);
    const timer = window.setTimeout(() => finish(null), timeoutMs);
  });
}

function getComposerText(el: HTMLElement | null): string {
  if (!el) return '';
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    return (el.value || '').trim();
  }
  return (el.textContent || '').trim();
}

function placeCaretInside(el: HTMLElement): void {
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

function fillComposer(el: HTMLElement, text: string): boolean {
  el.focus();

  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    const proto =
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, text);
    else el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return getComposerText(el).length > 0;
  }

  el.classList.remove('ql-blank');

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

  try {
    placeCaretInside(el);
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    el.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })
    );
  } catch {
    // fall through
  }

  if (getComposerText(el).length >= Math.min(20, text.length)) {
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    return true;
  }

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

function isButtonEnabled(btn: HTMLElement | null): boolean {
  if (!btn) return false;
  if ((btn as HTMLButtonElement).disabled) return false;
  if (btn.getAttribute('aria-disabled') === 'true') return false;
  if (btn.classList.contains('disabled')) return false;
  return true;
}

function tryAutoSend(provider: BridgeProvider, composer: HTMLElement): void {
  let attempts = 0;
  const maxAttempts = 25;
  const timer = window.setInterval(() => {
    attempts++;
    const activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || composer;
    if (getComposerText(activeComposer).length === 0) {
      window.clearInterval(timer);
      return;
    }

    const sendBtn = findVisible(SEND_SELECTORS[provider]);
    if (sendBtn && isButtonEnabled(sendBtn)) {
      window.clearInterval(timer);
      sendBtn.click();
      showStatusPill('NW · Context sent ✓', 'ok', 2600);
      return;
    }

    if (attempts >= maxAttempts) {
      window.clearInterval(timer);
      activeComposer.focus();
      activeComposer.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
        })
      );
      showStatusPill('NW · Context ready — press Enter', 'ok', 4000);
    }
  }, 180);
}

async function readPendingPrompt(): Promise<PendingPrompt | null> {
  const stored = await storageGet(PENDING_KEY);
  if (stored && stored[PENDING_KEY]) {
    return stored[PENDING_KEY] as PendingPrompt;
  }
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingPrompt) : null;
  } catch {
    return null;
  }
}

function clearPendingPrompt(): void {
  void storageRemove(PENDING_KEY);
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default defineContentScript({
  matches: ['https://claude.ai/*', 'https://gemini.google.com/*'],
  runAt: 'document_idle',
  async main() {
    const host = window.location.hostname;
    const provider: BridgeProvider | null = host.includes('claude.ai')
      ? 'claude'
      : host.includes('gemini.google.com')
        ? 'gemini'
        : null;
    if (!provider) return;

    const pending = await readPendingPrompt();
    if (!pending || pending.provider !== provider || !pending.prompt) return;
    if (!pending.ts || Date.now() - pending.ts > MAX_AGE_MS) {
      clearPendingPrompt();
      return;
    }

    showStatusPill('NW · Loading page context…', 'info');

    const composer = await waitForComposer(provider);
    if (!composer) {
      showStatusPill('NW · Press Ctrl+V to paste context', 'warn', 6000);
      return;
    }

    await sleep(450);

    let activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || composer;
    let filled = fillComposer(activeComposer, pending.prompt);

    await sleep(450);
    activeComposer = findVisible(COMPOSER_SELECTORS[provider]) || activeComposer;
    if (getComposerText(activeComposer).length < Math.min(20, pending.prompt.length)) {
      filled = fillComposer(activeComposer, pending.prompt);
      await sleep(250);
    }

    if (filled && getComposerText(activeComposer).length > 0) {
      clearPendingPrompt();
      tryAutoSend(provider, activeComposer);
    } else {
      clearPendingPrompt();
      showStatusPill('NW · Press Ctrl+V to paste context', 'warn', 6000);
    }
  },
});
