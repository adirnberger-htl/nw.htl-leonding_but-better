import { storageGet } from '@/lib/extStorage';
import {
  applyRootAttributes,
  DEFAULT_PREFS,
  readCachedPrefs,
  resolveTheme,
  writeCachedPrefs,
  type Prefs,
} from '@/lib/prefs';

function isHtmlDocument(): boolean {
  const ct = (document.contentType || '').toLowerCase();
  if (ct && !ct.includes('html')) return false;
  return true;
}

function injectEarlyFoucStyle(): void {
  if (document.querySelector('style[data-nw-theme-style="1"]')) return;
  const style = document.createElement('style');
  style.setAttribute('data-nw-theme-style', '1');
  style.textContent = [
    'html[data-nw-modern="on"] { margin: 0 !important; padding: 0 !important; background: #0c0c0f !important; }',
    'html[data-nw-modern="on"][data-nw-theme="light"] { background: #faf5ee !important; }',
    'html[data-nw-modern="on"][data-nw-ready="false"] { opacity: 0 !important; }',
    'html[data-nw-modern="on"] body { margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: none !important; float: none !important; background: transparent !important; }',
  ].join('\n');
  (document.head || document.documentElement).appendChild(style);
}

export default defineContentScript({
  matches: ['https://nw.htl-leonding.ac.at/*', 'http://nw.htl-leonding.ac.at/*'],
  allFrames: false,
  runAt: 'document_start',
  main() {
    if (!isHtmlDocument()) return;

    const cached = readCachedPrefs();
    applyRootAttributes(cached);

    if (cached.enabled && document.documentElement) {
      injectEarlyFoucStyle();
      document.documentElement.setAttribute('data-nw-ready', 'false');
      window.setTimeout(() => {
        if (document.documentElement?.getAttribute('data-nw-ready') === 'false') {
          document.documentElement.setAttribute('data-nw-ready', 'true');
        }
      }, 450);
    }

    void storageGet({ ...DEFAULT_PREFS }).then((stored) => {
      if (!stored) return;
      const merged: Prefs = { ...DEFAULT_PREFS, ...(stored as Partial<Prefs>) };
      writeCachedPrefs(merged);
      applyRootAttributes(merged);
    });

    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', () => {
        const prefs = readCachedPrefs();
        if (prefs.enabled && prefs.theme === 'system') {
          document.documentElement.setAttribute('data-nw-theme', resolveTheme('system'));
        }
      });
    }
  },
});
