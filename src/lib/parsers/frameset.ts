import { getFileMeta, isExternalUrl, resolveLegacyUrl, type FileMeta } from '../fileMeta';

export interface FrameInfo {
  index: number;
  name: string;
  src: string;
  resolvedUrl: string;
  rows: string;
  cols: string;
}

export interface FramesetSpec {
  topFrame: FrameInfo | null;
  sidebarFrame: FrameInfo | null;
  mainFrame: FrameInfo | null;
}

export interface SidebarNavItem {
  label: string;
  href: string;
  resolvedUrl: string;
  fileMeta: FileMeta | null;
  isExternal: boolean;
  section: string;
}

export interface ParsedSidebarMenu {
  title: string;
  items: SidebarNavItem[];
}

export function isFramesetDocument(doc: Document): boolean {
  return Boolean(doc.querySelector('frameset'));
}

export function collectFramesetSpec(doc: Document, baseUrl: string): FramesetSpec {
  const frames: FrameInfo[] = Array.from(doc.querySelectorAll('frame')).map((f, idx) => {
    const parentSet = f.closest('frameset');
    const src = f.getAttribute('src') || 'about:blank';
    let resolvedUrl = src;
    try {
      resolvedUrl = new URL(src, baseUrl).href;
    } catch {
      // keep raw src
    }
    return {
      index: idx,
      name: f.getAttribute('name') || `nw_frame_${idx}`,
      src,
      resolvedUrl,
      rows: parentSet ? parentSet.getAttribute('rows') || '' : '',
      cols: parentSet ? parentSet.getAttribute('cols') || '' : '',
    };
  });

  let topFrame: FrameInfo | null = null;
  let sidebarFrame: FrameInfo | null = null;
  let mainFrame: FrameInfo | null = null;

  for (const f of frames) {
    if (!topFrame && /^(top|head|header|banner|title|oben)$/i.test(f.name)) {
      topFrame = f;
    } else if (!sidebarFrame && /(nav|menu|left|side|toc|inhalt|links|index)/i.test(f.name)) {
      sidebarFrame = f;
    }
  }

  const remaining = frames.filter((f) => f !== topFrame && f !== sidebarFrame);
  if (!sidebarFrame && remaining.length >= 2) {
    const first = remaining[0];
    if (remaining.length >= 3 && first?.rows && !first.cols) {
      topFrame = topFrame || remaining.shift() || null;
    }
    sidebarFrame = remaining.shift() || null;
    mainFrame = remaining.shift() || null;
  } else if (remaining.length >= 1) {
    mainFrame = remaining.shift() || null;
  } else if (!mainFrame && sidebarFrame) {
    mainFrame = sidebarFrame;
    sidebarFrame = null;
  }

  return { topFrame, sidebarFrame, mainFrame };
}

function extractJsNavHref(el: Element): string | null {
  const onclick = el.getAttribute('onclick') || '';
  const href = el.getAttribute('href') || '';
  const combined = `${href} ${onclick}`;
  const m =
    combined.match(/(?:location(?:\.href)?|open)\s*[=(]\s*['"]([^'"]+)['"]/i) ||
    combined.match(/['"]([^'"]+\.(?:html?|php|pdf|zip|docx?|pptx?)(?:#[^'"]*)?)['"]/i);
  return m?.[1] || null;
}

export function parseSidebarMenu(doc: Document, baseUrl: string): ParsedSidebarMenu {
  const titleEl = doc.querySelector('h1, h2, h3, h4');
  const title = (titleEl?.textContent || doc.title || 'Navigation').replace(/\s+/g, ' ').trim();

  const items: SidebarNavItem[] = [];
  const seen = new Set<string>();
  let currentSection = '';

  const root = doc.body || doc.documentElement;
  if (!root) return { title, items };

  const walkerNodes = root.querySelectorAll('h1, h2, h3, h4, h5, a[href], a[onclick], area[href]');
  for (const node of Array.from(walkerNodes)) {
    const tag = node.tagName;
    if (/^H[1-5]$/.test(tag)) {
      const heading = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (heading && heading !== title) {
        currentSection = heading;
      }
      continue;
    }
    if (tag !== 'A' && tag !== 'AREA') continue;

    let href = (node.getAttribute('href') || '').trim();
    if (!href || href === '#' || href.startsWith('javascript:')) {
      href = extractJsNavHref(node) || '';
    }
    if (!href) continue;

    const label = (
      node.textContent ||
      node.getAttribute('alt') ||
      node.getAttribute('title') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    if (!label) continue;
    if (href === '../' || /^parent directory$/i.test(label)) continue;

    const resolvedUrl = resolveLegacyUrl(href, baseUrl, {
      doc,
      contextHint: `${currentSection} ${label}`,
    });

    const dedupeKey = `${label}|${resolvedUrl}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    items.push({
      label,
      href,
      resolvedUrl,
      fileMeta: getFileMeta(resolvedUrl),
      isExternal: isExternalUrl(resolvedUrl, baseUrl),
      section: currentSection,
    });
  }

  return { title, items };
}

/**
 * Fallback for legacy JS-generated frameset menus (e.g. dTree / document.write):
 * briefly loads the same-origin menu URL in a hidden 1px iframe so its JS runs,
 * harvests the rendered links, and removes the iframe immediately.
 */
export function harvestLiveFrameMenu(url: string, timeoutMs = 2500): Promise<ParsedSidebarMenu> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || !document.body) {
      resolve({ title: 'Navigation', items: [] });
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;border:0;';
    iframe.setAttribute('aria-hidden', 'true');

    let settled = false;
    const finish = (result: ParsedSidebarMenu) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      iframe.remove();
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      try {
        const doc = iframe.contentDocument;
        finish(doc ? parseSidebarMenu(doc, url) : { title: 'Navigation', items: [] });
      } catch {
        finish({ title: 'Navigation', items: [] });
      }
    }, timeoutMs);

    iframe.addEventListener(
      'load',
      () => {
        window.setTimeout(() => {
          try {
            const doc = iframe.contentDocument;
            finish(doc ? parseSidebarMenu(doc, doc.URL || url) : { title: 'Navigation', items: [] });
          } catch {
            finish({ title: 'Navigation', items: [] });
          }
        }, 180);
      },
      { once: true }
    );

    iframe.src = url;
    document.body.appendChild(iframe);
  });
}
