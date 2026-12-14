import { createApp } from 'vue';
import AppShell, { type InitialSnapshot } from '@/components/AppShell.vue';
import ModeSwitch from '@/components/ModeSwitch.vue';
import { classifyDocument } from '@/lib/fetcher';
import { collectFramesetSpec } from '@/lib/parsers/frameset';
import { neutralizeLegacyStylesheets } from '@/lib/parsers/lecture';
import {
  applyRootAttributes,
  loadPrefs,
  resolveTheme,
  savePrefs,
  subscribePrefs,
} from '@/lib/prefs';
import '@/styles/app.css';

function isHtmlDocument(): boolean {
  const ct = (document.contentType || '').toLowerCase();
  if (ct && !ct.includes('html')) return false;
  return true;
}

function captureInitialSnapshot(): InitialSnapshot {
  const url = window.location.href;
  const kind = classifyDocument(document);
  const title = (document.title || document.querySelector('h1')?.textContent || 'NW Leonding').trim();

  if (kind === 'frameset') {
    const framesetSpec = collectFramesetSpec(document, url);
    return {
      url,
      kind,
      title,
      doc: document.implementation.createHTMLDocument(title),
      framesetSpec,
    };
  }

  const clonedDoc = document.implementation.createHTMLDocument(title);
  if (document.body) {
    clonedDoc.body.replaceChildren(
      ...Array.from(document.body.childNodes).map((n) => clonedDoc.importNode(n, true))
    );
  }
  return {
    url,
    kind,
    title,
    doc: clonedDoc,
  };
}

function ensureCleanBodyForModernApp(): HTMLBodyElement {
  document.querySelectorAll('frameset, noframes').forEach((n) => n.remove());
  let body = document.body as HTMLBodyElement | null;
  if (!body || body.tagName !== 'BODY') {
    body = document.createElement('body');
    document.documentElement.appendChild(body);
  }
  for (const attr of Array.from(body.attributes)) {
    body.removeAttribute(attr.name);
  }
  body.replaceChildren();
  body.style.margin = '0';
  body.style.padding = '0';
  body.style.width = '100%';
  body.style.maxWidth = 'none';
  body.style.float = 'none';
  return body;
}

export default defineContentScript({
  matches: ['https://nw.htl-leonding.ac.at/*', 'http://nw.htl-leonding.ac.at/*'],
  allFrames: false,
  runAt: 'document_end',
  cssInjectionMode: 'ui',
  async main(ctx) {
    if (!isHtmlDocument()) return;

    const prefs = await loadPrefs();
    applyRootAttributes(prefs);

    if (!prefs.enabled) {
      // Original mode: keep page completely untouched, mount only top-right switch pill
      const ui = await createShadowRootUi(ctx, {
        name: 'nw-mode-switch-overlay',
        position: 'overlay',
        zIndex: 2147483647,
        onMount(container, _shadow, shadowHost) {
          shadowHost.id = 'nw-mode-switch-host';
          shadowHost.setAttribute('data-mode', 'original');
          shadowHost.style.cssText = 'position:fixed;top:8px;right:16px;z-index:2147483647;';
          const app = createApp(ModeSwitch, {
            enabled: false,
            theme: resolveTheme(prefs.theme),
            onChange: async (nextEnabled: boolean) => {
              if (!nextEnabled) return;
              await savePrefs({ enabled: true });
              window.location.reload();
            },
          });
          app.mount(container);
          return app;
        },
        onRemove(app) {
          app?.unmount();
        },
      });
      ui.mount();
      // Reload into Modern mode if toggled ON from the toolbar popup while in Original mode
      subscribePrefs((updated) => {
        if (updated.enabled) {
          window.location.reload();
        }
      });
      return;
    }

    // Modern mode: snapshot current document before clearing & mounting Vue SPA
    const snapshot = captureInitialSnapshot();
    neutralizeLegacyStylesheets(document);
    if (document.readyState !== 'complete') {
      window.addEventListener('load', () => neutralizeLegacyStylesheets(document), { once: true });
    }
    ensureCleanBodyForModernApp();

    const ui = await createShadowRootUi(ctx, {
      name: 'nw-modern-app',
      position: 'inline',
      anchor: 'body',
      onMount(container, _shadow, shadowHost) {
        shadowHost.id = 'nw-modern-app-host';
        shadowHost.style.display = 'block';
        shadowHost.style.width = '100%';
        const app = createApp(AppShell, {
          initialPrefs: prefs,
          snapshot,
        });
        app.mount(container);
        return app;
      },
      onRemove(app) {
        app?.unmount();
      },
    });

    ui.mount();
  },
});
