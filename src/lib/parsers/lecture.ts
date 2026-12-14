import { getFileMeta, isExternalUrl } from '../fileMeta';

export interface SearchItem {
  id: string;
  label: string;
  kind: 'Heading' | 'Link' | 'File' | 'Navigation';
  source: string;
  href?: string;
  headingId?: string;
  isExternal?: boolean;
}

export interface TransformedLecture {
  title: string;
  container: HTMLDivElement;
  searchItems: SearchItem[];
}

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

export function neutralizeLegacyStylesheets(doc: Document = document): void {
  const sheets = Array.from(doc.styleSheets || []);
  for (const sheet of sheets) {
    try {
      const href = sheet.href || '';
      if (href.startsWith('chrome-extension://') || href.startsWith('moz-extension://')) continue;
      const owner = sheet.ownerNode as Element | null;
      if (owner?.hasAttribute?.('data-nw-theme-style')) continue;
      if (owner?.textContent?.includes('data-nw-modern')) continue;
      sheet.disabled = true;
    } catch {
      // Ignore inaccessible sheets
    }
  }
}

export function isHomePath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase();
  return clean === '' || /^\/(index\.(html?|php)|home\.html?|start\.html?)$/.test(clean);
}

function isDataTable(table: HTMLTableElement): boolean {
  if (table.querySelector('table')) return false;
  if (table.querySelector('h1, h2')) return false;
  const rows = Array.from(table.rows || []);
  if (rows.length < 2) return false;

  const maxCols = Math.max(...rows.map((r) => r.cells.length), 0);
  if (maxCols < 2) return false;

  if (table.querySelector('thead') || table.querySelector('th')) return true;

  const denseParagraphCell = Array.from(table.querySelectorAll('td')).some(
    (td) => td.querySelectorAll('p').length >= 3 || (td.textContent || '').trim().length > 450
  );
  if (denseParagraphCell) return false;

  return rows.length >= 3 && maxCols >= 2;
}

function resolveAttrUrl(raw: string | null, baseUrl: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return trimmed;
  }
}

function createSlug(text: string, idx: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug ? `nw-h-${slug}-${idx}` : `nw-h-${idx}`;
}

export function transformLectureDocument(
  sourceDoc: Document,
  baseUrl: string,
  options: { pdfPreview: boolean }
): TransformedLecture {
  const targetDoc = typeof document !== 'undefined' ? document : sourceDoc;
  const container = targetDoc.createElement('div');
  container.className = 'nw-lecture-body';

  const sourceBody = sourceDoc.body || sourceDoc.documentElement;
  if (sourceBody) {
    for (const child of Array.from(sourceBody.childNodes)) {
      container.appendChild(targetDoc.importNode(child, true));
    }
  }

  // Strip executable/style tags from cloned content
  container
    .querySelectorAll('script, style, noscript, link[rel="stylesheet"], meta, title')
    .forEach((n) => n.remove());

  // Sanitize legacy HTML attributes, inline colors/fonts, and deprecated tags
  const nodes = Array.from(container.querySelectorAll('*'));
  for (const node of nodes) {
    if (node.closest('svg')) continue;

    const tag = node.tagName;
    for (const attr of LEGACY_ATTRS) {
      if (attr === 'size' && (tag === 'INPUT' || tag === 'SELECT')) continue;
      if (attr === 'color' && tag === 'INPUT') continue;
      if (node.hasAttribute(attr)) {
        node.removeAttribute(attr);
      }
    }

    if ((tag === 'TABLE' || tag === 'TD' || tag === 'TH' || tag === 'DIV') && node.hasAttribute('width')) {
      node.removeAttribute('width');
    }

    const htmlEl = node as HTMLElement;
    if (htmlEl.style && node.getAttribute('style')) {
      htmlEl.style.removeProperty('color');
      htmlEl.style.removeProperty('background');
      htmlEl.style.removeProperty('background-color');
      htmlEl.style.removeProperty('background-image');
      htmlEl.style.removeProperty('font-family');
      htmlEl.style.removeProperty('text-shadow');
      htmlEl.style.removeProperty('box-shadow');
      htmlEl.style.removeProperty('-webkit-text-fill-color');
      if (tag !== 'IMG' && tag !== 'SVG' && tag !== 'CANVAS') {
        htmlEl.style.removeProperty('font-size');
      }
      if (tag === 'TABLE' || tag === 'TD' || tag === 'TH') {
        htmlEl.style.removeProperty('width');
        htmlEl.style.removeProperty('border');
        htmlEl.style.removeProperty('border-color');
      }
    }

    if (tag === 'MARQUEE' || tag === 'BLINK') {
      const span = targetDoc.createElement('span');
      while (node.firstChild) span.appendChild(node.firstChild);
      node.parentNode?.replaceChild(span, node);
      continue;
    }

    // Normalize media URLs relative to source document URL
    if (tag === 'IMG' || tag === 'SOURCE' || tag === 'IFRAME') {
      const rawSrc = node.getAttribute('src');
      const resolved = resolveAttrUrl(rawSrc, baseUrl);
      if (resolved && resolved !== rawSrc) {
        node.setAttribute('src', resolved);
      }
    }
  }

  // Classify & wrap tables
  for (const table of Array.from(container.querySelectorAll('table'))) {
    if (table.closest('.nw-table-wrap')) continue;
    if (isDataTable(table)) {
      table.classList.add('nw-data-table');
      const wrap = targetDoc.createElement('div');
      wrap.className = 'nw-table-wrap';
      if (table.parentNode) {
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
      }
    } else {
      table.classList.add('nw-layout-table');
    }
  }

  // Enhance links (external indicators, file badges, PDF preview trigger, resolved URLs)
  for (const a of Array.from(container.querySelectorAll('a[href]'))) {
    const rawHref = a.getAttribute('href');
    if (!rawHref) continue;

    const resolvedHref = resolveAttrUrl(rawHref, baseUrl);
    if (resolvedHref && !rawHref.startsWith('#')) {
      a.setAttribute('data-nw-raw-href', rawHref);
      a.setAttribute('href', resolvedHref);
    }

    const hasText = Boolean((a.textContent || '').trim());

    if (isExternalUrl(rawHref, baseUrl)) {
      a.setAttribute('target', '_blank');
      const relTokens = new Set((a.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
      relTokens.add('noopener');
      relTokens.add('noreferrer');
      a.setAttribute('rel', Array.from(relTokens).join(' '));
      if (hasText) {
        try {
          const urlObj = new URL(rawHref, baseUrl);
          const domain = urlObj.hostname.replace(/^www\./i, '');
          const hostChip = targetDoc.createElement('span');
          hostChip.className = 'nw-ext-host';
          hostChip.textContent = `${domain} ↗`;
          hostChip.title = `Opens ${urlObj.href} in a new tab`;
          a.insertAdjacentElement('afterend', hostChip);
        } catch {
          // ignore
        }
      }
    }

    if (!hasText && a.querySelector('img')) continue;

    const meta = getFileMeta(rawHref);
    if (!meta) continue;

    const badge = targetDoc.createElement('span');
    badge.className = `nw-file-badge ${meta.cls}`;
    badge.textContent = meta.label;
    a.insertAdjacentElement('afterend', badge);

    if (meta.isPdf && options.pdfPreview && resolvedHref) {
      const label = (a.textContent || '').trim() || resolvedHref.split('/').pop() || 'Document.pdf';
      const previewBtn = targetDoc.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'nw-preview-btn';
      previewBtn.title = 'Quick preview PDF inline';
      previewBtn.setAttribute('data-nw-preview-url', resolvedHref);
      previewBtn.setAttribute('data-nw-preview-title', label);
      previewBtn.textContent = 'Preview';
      badge.insertAdjacentElement('afterend', previewBtn);
    }
  }

  // Enhance code blocks (<pre>) & inline <code>
  for (const pre of Array.from(container.querySelectorAll('pre'))) {
    if (pre.closest('.nw-code-wrap')) continue;
    const rawText = (pre.textContent || '').replace(/^\n+|\n+$/g, '');
    if (!rawText.trim()) continue;

    const wrap = targetDoc.createElement('div');
    wrap.className = 'nw-code-wrap';

    const copyBtn = targetDoc.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'nw-copy-btn';
    copyBtn.title = 'Copy code snippet';
    copyBtn.setAttribute('aria-label', 'Copy code snippet');
    copyBtn.setAttribute('data-nw-copy-block', '1');
    copyBtn.textContent = 'Copy';

    if (pre.parentNode) {
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      wrap.appendChild(copyBtn);
    }
  }

  for (const code of Array.from(container.querySelectorAll('code'))) {
    if (code.closest('pre')) continue;
    const txt = (code.textContent || '').trim();
    if (!txt || txt.length < 2 || txt.length > 160) continue;
    code.classList.add('nw-inline-copy');
    code.setAttribute('data-nw-inline-copy', '1');
    code.title = 'Click to copy';
  }

  // Collect headings & links for command palette
  const searchItems: SearchItem[] = [];
  const seen = new Set<string>();
  let hIdx = 0;

  for (const h of Array.from(container.querySelectorAll('h1, h2, h3, h4'))) {
    const label = (h.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label) continue;
    if (!h.id) {
      h.id = createSlug(label, hIdx++);
    }
    const key = `h:${label.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    searchItems.push({
      id: `heading-${h.id}`,
      label,
      kind: 'Heading',
      source: 'Page',
      headingId: h.id,
    });
  }

  for (const a of Array.from(container.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('javascript:')) continue;
    const label = (a.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label) continue;
    const key = `a:${label.toLowerCase()}:${href}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const meta = getFileMeta(href);
    searchItems.push({
      id: `link-${searchItems.length}`,
      label,
      kind: meta ? 'File' : 'Link',
      source: meta ? meta.label : 'Page',
      href,
      isExternal: isExternalUrl(href, baseUrl),
    });
  }

  const title =
    (sourceDoc.title || container.querySelector('h1')?.textContent || 'NW Leonding')
      .replace(/\s+/g, ' ')
      .trim();

  return { title, container, searchItems };
}
