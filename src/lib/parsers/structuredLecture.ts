import {
  getFileMeta,
  isDynamicAppPath,
  isDynamicAppUrl,
  isExternalUrl,
  isSpaNavigableUrl,
  resolveLegacyUrl,
  type FileMeta,
} from '../fileMeta';
import type { ApacheEntry } from './apache';
import { isHomePath, type SearchItem } from './lecture';

export interface ResourceItem {
  id: string;
  label: string;
  href: string;
  filename: string;
  meta: FileMeta;
}

export interface NavCardItem {
  id: string;
  label: string;
  href: string;
  description: string;
  pathHint: string;
  category: string;
  isExternal: boolean;
  isDynamicApp: boolean;
  isDir: boolean;
  domain: string;
  fileMeta: FileMeta | null;
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface CodeBlockData {
  code: string;
  preNode: HTMLPreElement;
  language: string;
}

export interface CalloutData {
  tone: 'warning' | 'info';
  title: string;
  text: string;
}

export interface RichTableRow {
  cells: HTMLDivElement[];
  searchText: string;
}

export interface TableBlockData {
  headers: string[];
  rows: RichTableRow[];
  isData: boolean;
  htmlNode: HTMLDivElement;
}

export interface FigureBlockData {
  kind: 'img' | 'svg';
  alt: string;
  src?: string;
  width?: number;
  height?: number;
  svgNode?: SVGSVGElement;
}

export type LectureBlock =
  | { id: string; type: 'heading'; level: 2 | 3 | 4; text: string; anchorId: string }
  | { id: string; type: 'callout'; data: CalloutData }
  | { id: string; type: 'navGrid'; items: NavCardItem[] }
  | { id: string; type: 'resources'; items: ResourceItem[] }
  | { id: string; type: 'code'; data: CodeBlockData }
  | { id: string; type: 'table'; data: TableBlockData }
  | { id: string; type: 'figure'; data: FigureBlockData }
  | { id: string; type: 'prose'; node: HTMLDivElement };

export interface LectureSection {
  id: string;
  heading: { text: string; anchorId: string; level: 2 | 3 | 4 } | null;
  blocks: LectureBlock[];
}

export interface StructuredLecture {
  title: string;
  subtitle: string;
  eyebrow: string;
  pageMode: 'portal' | 'lecture';
  isDynamicApp: boolean;
  isContentPage: boolean;
  hasForm: boolean;
  codeBlockCount: number;
  dataTableCount: number;
  hasSubstantialFigure: boolean;
  internalNavLinkCount: number;
  nonLinkWordCount: number;
  readingMinutes: number;
  wordCount: number;
  blocks: LectureBlock[];
  sections: LectureSection[];
  headings: TocHeading[];
  resources: ResourceItem[];
  searchItems: SearchItem[];
  rawMarkdownRoot: HTMLDivElement;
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

const STRUCTURAL_WRAPPER_TAGS = new Set([
  'CENTER',
  'MAIN',
  'ARTICLE',
  'SECTION',
  'HEADER',
  'FOOTER',
  'ASIDE',
]);

function resolveUrl(raw: string | null, baseUrl: string, contextHint = ''): string {
  return resolveLegacyUrl(raw, baseUrl, { contextHint });
}

function createSlug(text: string, idx: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug ? `nw-h-${slug}-${idx}` : `nw-h-${idx}`;
}

export function detectCodeLanguage(code: string): string {
  const sample = code.trim();
  if (
    /\b(interface\s+(gigabit|fast|vlan|loopback)|encapsulation\s+dot1q|ip\s+address|no\s+shutdown|router\s+(ospf|rip|bgp)|switchport|R\d+\(config)/i.test(
      sample
    )
  ) {
    return 'Cisco IOS';
  }
  if (
    /^\s*(ping|traceroute|tracert|ip\s+addr|ip\s+route|ifconfig|netstat|ss\s+|curl\s+|ssh\s+|nmap\s+|tcpdump|sudo\s+|apt\s+|systemctl|chmod|grep|awk)\b/im.test(
      sample
    )
  ) {
    return 'Shell / CLI';
  }
  if (/\b(public\s+class|System\.out\.println|ServerSocket|import\s+java\.)/.test(sample)) {
    return 'Java';
  }
  if (/\b(SELECT|INSERT\s+INTO|CREATE\s+TABLE|UPDATE\s+\w+\s+SET)\b/i.test(sample)) {
    return 'SQL';
  }
  if (/\b(def\s+\w+\(|import\s+\w+|from\s+\w+\s+import)\b/.test(sample)) {
    return 'Python';
  }
  if (/^\s*<(!DOCTYPE|html|div|table|svg)/i.test(sample)) {
    return 'HTML';
  }
  return 'Code';
}

function isFormLayoutTable(table: HTMLTableElement): boolean {
  if (table.querySelector('thead, th')) return false;
  return Boolean(table.querySelector('input, select, textarea, button'));
}

function isDataTableElement(table: HTMLTableElement): boolean {
  if (table.querySelector('table')) return false;
  if (table.querySelector('h1, h2')) return false;
  // Never split a table if a <form> sits directly under <table>/<tbody>/<tr> or if it's a pure form layout table
  if (table.querySelector('table > form, tbody > form, tr > form')) return false;
  if (isFormLayoutTable(table)) return false;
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

function isPageWrapperTable(table: HTMLTableElement, isOnlyChild: boolean): boolean {
  if (isDataTableElement(table)) return false;
  if (isFormLayoutTable(table)) return false;
  if (table.querySelector('h1, h2, h3, ul, ol, pre, nav')) return true;
  if (isOnlyChild && table.querySelectorAll('a[href]').length >= 2) return true;
  return false;
}

function extractPrePlainText(pre: Element): string {
  const clone = pre.cloneNode(true) as Element;
  clone.querySelectorAll('br').forEach((br) => {
    br.replaceWith('\n');
  });
  return (clone.textContent || '').replace(/^\r?\n|\r?\n$/g, '');
}

function sanitizePreElement(
  sourcePre: Element,
  baseUrl: string,
  targetDoc: Document,
  pdfPreview: boolean
): HTMLPreElement {
  const pre = targetDoc.createElement('pre');
  pre.className = 'nw-raw-pre';
  for (const child of Array.from(sourcePre.childNodes)) {
    pre.appendChild(targetDoc.importNode(child, true));
  }

  // Strip executable tags & legacy font-family/black-text overrides while keeping exact whitespace, <br>, <b>, <u>, <em>
  pre.querySelectorAll('script, style, noscript').forEach((n) => n.remove());

  for (const node of Array.from(pre.querySelectorAll('*'))) {
    const tag = node.tagName;
    // Preserve readable highlight colors (red/green/blue/orange) from <font color="..."> via data attribute
    const rawColor =
      node.getAttribute('color') || (node as HTMLElement).style?.color || '';
    if (rawColor) {
      const c = rawColor.trim().toLowerCase();
      if (/red|#f00|#ff0000|#c00|#cc0000|#e00|#800000/.test(c)) {
        node.setAttribute('data-nw-hl', 'red');
      } else if (/green|#080|#008000|#0a0|#00aa00|#006400/.test(c)) {
        node.setAttribute('data-nw-hl', 'green');
      } else if (/blue|#00f|#0000ff|#0066cc|#0000cc/.test(c)) {
        node.setAttribute('data-nw-hl', 'blue');
      } else if (/orange|#f60|#ff8800|#cc6600/.test(c)) {
        node.setAttribute('data-nw-hl', 'amber');
      }
    }

    for (const attr of LEGACY_ATTRS) {
      if (node.hasAttribute(attr)) node.removeAttribute(attr);
    }

    const htmlEl = node as HTMLElement;
    if (htmlEl.style && node.getAttribute('style')) {
      htmlEl.style.removeProperty('color');
      htmlEl.style.removeProperty('background');
      htmlEl.style.removeProperty('background-color');
      htmlEl.style.removeProperty('font-family');
      htmlEl.style.removeProperty('font-size');
      htmlEl.style.removeProperty('line-height');
    }

    if (tag === 'A' && node.hasAttribute('href')) {
      const rawHref = node.getAttribute('href');
      const resolved = resolveUrl(rawHref, baseUrl);
      if (resolved && rawHref && !rawHref.startsWith('#')) {
        node.setAttribute('href', resolved);
      }
      if (isExternalUrl(rawHref, baseUrl)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else {
        node.removeAttribute('target');
        if (isSpaNavigableUrl(rawHref, baseUrl)) {
          node.setAttribute('data-nw-internal-ref', '1');
        }
      }
      if (pdfPreview && resolved && getFileMeta(rawHref)?.isPdf) {
        node.setAttribute('data-nw-preview-url', resolved);
      }
    }
  }

  return pre;
}

function extractFilename(href: string): string {
  try {
    const u = new URL(href);
    const seg = u.pathname.split('/').filter(Boolean).pop() || href;
    return decodeURIComponent(seg);
  } catch {
    return href.split('/').pop() || href;
  }
}

function extractPathHint(resolvedUrl: string, isExternal: boolean): string {
  try {
    const u = new URL(resolvedUrl);
    if (isExternal) return u.hostname.replace(/^www\./i, '');
    const clean = decodeURIComponent(u.pathname + u.hash);
    return clean.length > 42 ? `...${clean.slice(-39)}` : clean;
  } catch {
    return '';
  }
}

function extractDomain(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function extractEyebrow(baseUrl: string): string {
  try {
    const u = new URL(baseUrl);
    const segs = u.pathname
      .split('/')
      .filter(Boolean)
      .slice(0, -1)
      .map((s) => decodeURIComponent(s));
    if (segs.length > 0) return segs.join(' / ').toUpperCase();
  } catch {
    // ignore
  }
  return 'HTL LEONDING · NETZWERKTECHNIK';
}

function isDirUrl(href: string, baseUrl: string): boolean {
  try {
    const u = new URL(href, baseUrl);
    return u.pathname.endsWith('/');
  } catch {
    return href.endsWith('/');
  }
}

function detectSemanticStatus(rawColor: string): 'ok' | 'err' | 'warn' | null {
  const c = rawColor.trim().toLowerCase();
  if (!c) return null;
  if (
    /^(green|darkgreen|forestgreen|limegreen|seagreen|#00?8000|#00?a000|#0a0|#080|#006400|#ccffcc|#d4edda|#c8e6c9|#e6ffe6|lightgreen|palegreen)$/.test(
      c
    ) ||
    /rgb\(\s*0?\d\d?\s*,\s*(1[2-9]\d|2\d\d)\s*,\s*0?\d\d?\s*\)/.test(c)
  ) {
    return 'ok';
  }
  if (
    /^(red|darkred|crimson|firebrick|#ff0000|#f00|#cc0000|#c00|#800000|#ffcccc|#f8d7da|#ffcdd2|#ffe6e6|salmon|lightcoral)$/.test(
      c
    ) ||
    /rgb\(\s*(1[89]\d|2\d\d)\s*,\s*0?\d\d?\s*,\s*0?\d\d?\s*\)/.test(c)
  ) {
    return 'err';
  }
  if (
    /^(orange|darkorange|goldenrod|#ff8800|#f60|#cc6600|#fff3cd|#ffffcc|#ffe0b2|gold)$/.test(c)
  ) {
    return 'warn';
  }
  return null;
}

function cleanElementTree(
  root: Element,
  baseUrl: string,
  targetDoc: Document,
  pdfPreview: boolean,
  preserveStatusTints = false
): void {
  root
    .querySelectorAll('script, style, noscript, link[rel="stylesheet"], meta, title')
    .forEach((n) => n.remove());

  for (const node of Array.from(root.querySelectorAll('*'))) {
    if (node.closest('svg')) continue;
    const tag = node.tagName;

    if (preserveStatusTints && tag !== 'BODY' && tag !== 'TABLE') {
      const htmlStyle = (node as HTMLElement).style;
      const colorCandidate =
        node.getAttribute('color') ||
        htmlStyle?.color ||
        node.getAttribute('bgcolor') ||
        htmlStyle?.backgroundColor ||
        '';
      const status = detectSemanticStatus(colorCandidate);
      if (status) {
        node.setAttribute('data-nw-status', status);
      }
    }

    for (const attr of LEGACY_ATTRS) {
      if (attr === 'size' && (tag === 'INPUT' || tag === 'SELECT')) continue;
      if (attr === 'color' && tag === 'INPUT') continue;
      if (node.hasAttribute(attr)) node.removeAttribute(attr);
    }

    if (
      (tag === 'TABLE' || tag === 'TD' || tag === 'TH' || tag === 'DIV') &&
      node.hasAttribute('width')
    ) {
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

    if (tag === 'IMG' || tag === 'SOURCE' || tag === 'IFRAME') {
      const rawSrc = node.getAttribute('src');
      const resolved = resolveUrl(rawSrc, baseUrl);
      if (resolved && resolved !== rawSrc) node.setAttribute('src', resolved);
    }

    if (tag === 'FORM') {
      const rawAction = node.getAttribute('action');
      if (rawAction && !rawAction.startsWith('#') && !rawAction.startsWith('javascript:')) {
        const resolved = resolveUrl(rawAction, baseUrl);
        if (resolved && resolved !== rawAction) node.setAttribute('action', resolved);
      }
    }
  }

  for (const code of Array.from(root.querySelectorAll('code'))) {
    if (code.closest('pre')) continue;
    const txt = (code.textContent || '').trim();
    if (!txt || txt.length < 2 || txt.length > 160) continue;
    code.classList.add('nw-inline-copy');
    code.setAttribute('data-nw-inline-copy', '1');
    code.title = 'Click to copy';
  }

  for (const a of Array.from(root.querySelectorAll('a[href]'))) {
    const rawHref = a.getAttribute('href');
    if (!rawHref) continue;
    const resolved = resolveUrl(rawHref, baseUrl);
    if (resolved && !rawHref.startsWith('#')) {
      a.setAttribute('data-nw-raw-href', rawHref);
      a.setAttribute('href', resolved);
    }

    const hasText = Boolean((a.textContent || '').trim());
    if (isExternalUrl(rawHref, baseUrl)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      if (hasText) {
        try {
          const urlObj = new URL(rawHref, baseUrl);
          const domain = urlObj.hostname.replace(/^www\./i, '');
          const chip = targetDoc.createElement('span');
          chip.className = 'nw-ext-host';
          chip.textContent = `${domain} ↗`;
          chip.title = `Opens ${urlObj.href} in a new tab`;
          a.insertAdjacentElement('afterend', chip);
        } catch {
          // ignore
        }
      }
    } else {
      const target = (a.getAttribute('target') || '').trim();
      if (target && target !== '_blank') {
        a.removeAttribute('target');
      }
      if (isSpaNavigableUrl(rawHref, baseUrl)) {
        a.setAttribute('data-nw-internal-ref', '1');
      }
    }

    if (!hasText && a.querySelector('img')) continue;
    const meta = getFileMeta(rawHref);
    if (!meta) continue;

    const badge = targetDoc.createElement('span');
    badge.className = `nw-file-badge ${meta.cls}`;
    badge.textContent = meta.label;
    a.insertAdjacentElement('afterend', badge);

    if (meta.isPdf && pdfPreview && resolved) {
      const label = (a.textContent || '').trim() || extractFilename(resolved);
      const btn = targetDoc.createElement('button');
      btn.type = 'button';
      btn.className = 'nw-preview-btn';
      btn.setAttribute('data-nw-preview-url', resolved);
      btn.setAttribute('data-nw-preview-title', label);
      btn.textContent = 'Preview';
      badge.insertAdjacentElement('afterend', btn);
    }
  }
}

function makeNavCard(
  a: Element,
  baseUrl: string,
  id: string,
  extraDescription = '',
  category = ''
): NavCardItem | null {
  const rawHref = a.getAttribute('href') || '';
  if (!rawHref || rawHref.startsWith('javascript:')) return null;
  const resolved = resolveUrl(rawHref, baseUrl);
  const label =
    (a.textContent || '').replace(/\s+/g, ' ').trim() ||
    a.querySelector('img')?.getAttribute('alt')?.trim() ||
    extractFilename(resolved);
  if (!label) return null;

  const ext = isExternalUrl(rawHref, baseUrl);
  const dynamicApp = !ext && isDynamicAppUrl(resolved, baseUrl);
  const meta = getFileMeta(rawHref);
  const isDir = !ext && !meta && isDirUrl(rawHref, baseUrl);

  return {
    id,
    label,
    href: resolved,
    description: extraDescription.trim(),
    pathHint: extractPathHint(resolved, ext),
    category: category.trim(),
    isExternal: ext,
    isDynamicApp: dynamicApp,
    isDir,
    domain: ext ? extractDomain(rawHref, baseUrl) : '',
    fileMeta: meta,
  };
}

function tryExtractResourceList(
  listEl: Element,
  baseUrl: string,
  idPrefix: string
): ResourceItem[] | null {
  const listItems = Array.from(listEl.children).filter((c) => c.tagName === 'LI');
  if (listItems.length === 0) return null;

  const extracted: ResourceItem[] = [];
  for (let i = 0; i < listItems.length; i++) {
    const li = listItems[i];
    if (!li || li.querySelector('ul, ol')) return null;
    const links = li.querySelectorAll('a[href]');
    if (links.length !== 1) return null;
    const a = links[0]!;
    const rawHref = a.getAttribute('href') || '';
    const meta = getFileMeta(rawHref);
    if (!meta) return null;
    const resolved = resolveUrl(rawHref, baseUrl);
    const label = (a.textContent || '').replace(/\s+/g, ' ').trim() || extractFilename(resolved);
    extracted.push({
      id: `${idPrefix}-${i}`,
      label,
      href: resolved,
      filename: extractFilename(resolved),
      meta,
    });
  }

  return extracted.length > 0 ? extracted : null;
}

interface ExtractedNavGroup {
  heading: string | null;
  items: NavCardItem[];
}

/**
 * Extracts flat OR nested <ul>/<ol> navigation lists into grouped NavCardItems.
 */
function tryExtractNavListGroups(
  listEl: Element,
  baseUrl: string,
  idPrefix: string,
  allowSingleItem = false
): ExtractedNavGroup[] | null {
  const listItems = Array.from(listEl.children).filter((c) => c.tagName === 'LI');
  if (listItems.length === 0) return null;

  const hasNestedLists = listItems.some((li) => Boolean(li.querySelector('ul, ol')));

  if (hasNestedLists) {
    const groups: ExtractedNavGroup[] = [];
    for (let i = 0; i < listItems.length; i++) {
      const li = listItems[i]!;
      const subList = li.querySelector('ul, ol');
      // Direct heading/label text of parent <li> excluding nested list text
      const clone = li.cloneNode(true) as Element;
      clone.querySelectorAll('ul, ol').forEach((n) => n.remove());
      const groupTitle = (clone.textContent || '').replace(/\s+/g, ' ').trim();
      const parentDirectLink = clone.querySelector('a[href]');

      const items: NavCardItem[] = [];
      if (parentDirectLink) {
        const card = makeNavCard(parentDirectLink, baseUrl, `${idPrefix}-g${i}-main`, '', groupTitle);
        if (card) items.push(card);
      }

      if (subList) {
        const subLinks = Array.from(subList.querySelectorAll('a[href]'));
        for (let j = 0; j < subLinks.length; j++) {
          const a = subLinks[j]!;
          const parentLi = a.closest('li');
          const linkText = (a.textContent || '').replace(/\s+/g, ' ').trim();
          const liText = (parentLi?.textContent || '').replace(/\s+/g, ' ').trim();
          const extra =
            parentLi && parentLi.querySelectorAll('a[href]').length === 1
              ? liText.replace(linkText, '').replace(/^[\s–—:-]+|[\s–—:-]+$/g, '').trim()
              : '';
          const card = makeNavCard(
            a,
            baseUrl,
            `${idPrefix}-g${i}-${j}`,
            extra.length <= 120 ? extra : '',
            groupTitle
          );
          if (card) items.push(card);
        }
      }

      if (items.length > 0) {
        groups.push({ heading: groupTitle || null, items });
      }
    }
    return groups.length > 0 ? groups : null;
  }

  // Flat list
  const minItems = allowSingleItem ? 1 : 2;
  if (listItems.length < minItems) return null;

  const items: NavCardItem[] = [];
  let matchedLi = 0;

  for (let i = 0; i < listItems.length; i++) {
    const li = listItems[i]!;
    const links = Array.from(li.querySelectorAll('a[href]'));
    if (links.length === 0) continue;

    const fullText = (li.textContent || '').replace(/\s+/g, ' ').trim();
    const linkTextTotal = links.reduce(
      (sum, a) => sum + (a.textContent || '').replace(/\s+/g, ' ').trim().length,
      0
    );
    const nonLinkLen = Math.max(0, fullText.length - linkTextTotal);
    if (nonLinkLen > 140) return null;

    matchedLi++;
    if (links.length === 1) {
      const a = links[0]!;
      const linkText = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const extra = fullText
        .replace(linkText, '')
        .replace(/^[\s–—:-]+|[\s–—:-]+$/g, '')
        .trim();
      const card = makeNavCard(a, baseUrl, `${idPrefix}-${i}`, extra);
      if (card) items.push(card);
    } else {
      for (let j = 0; j < links.length; j++) {
        const card = makeNavCard(links[j]!, baseUrl, `${idPrefix}-${i}-${j}`);
        if (card) items.push(card);
      }
    }
  }

  if (items.length < minItems || matchedLi / listItems.length < 0.65) return null;
  return [{ heading: null, items }];
}

/**
 * Extracts a classic HTL link-table (including tables with spacer rows & category subheaders) into NavCardItems.
 */
function tryExtractNavTable(
  table: HTMLTableElement,
  baseUrl: string,
  idPrefix: string
): NavCardItem[] | null {
  if (table.querySelector('table, form, input, select, pre')) return null;
  const rows = Array.from(table.rows || []);
  if (rows.length === 0) return null;

  const cards: NavCardItem[] = [];
  let currentCategory = '';
  let contentRows = 0;
  let rowsWithPrimaryLinks = 0;

  for (let r = 0; r < rows.length; r++) {
    const tr = rows[r]!;
    const rawText = (tr.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    if (!rawText) continue; // ignore empty spacer rows

    const links = Array.from(tr.querySelectorAll('a[href]'));
    const cells = Array.from(tr.cells);

    // Header or category banner row (no links)
    if (links.length === 0) {
      if (r === 0 && tr.querySelector('th')) continue;
      if (cells.length === 1 && rawText.length <= 60) {
        currentCategory = rawText;
        continue;
      }
      contentRows++;
      continue;
    }

    contentRows++;
    const firstCellHasLink = Boolean(cells[0]?.querySelector('a[href]'));
    const linkCellsCount = cells.filter((c) => Boolean(c.querySelector('a[href]'))).length;

    if (!firstCellHasLink && linkCellsCount < Math.ceil(cells.length / 2)) {
      continue;
    }

    rowsWithPrimaryLinks++;

    if (links.length === 1) {
      const link = links[0]!;
      const linkText = (link.textContent || '').replace(/\s+/g, ' ').trim();
      const descParts = cells
        .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
        .filter((t) => t && t !== linkText);
      const description = descParts.join(' · ').slice(0, 140);
      const card = makeNavCard(link, baseUrl, `${idPrefix}-r${r}`, description, currentCategory);
      if (card) cards.push(card);
    } else {
      for (let c = 0; c < links.length; c++) {
        const card = makeNavCard(links[c]!, baseUrl, `${idPrefix}-r${r}-c${c}`, '', currentCategory);
        if (card) cards.push(card);
      }
    }
  }

  if (cards.length < 2 || contentRows === 0 || rowsWithPrimaryLinks / contentRows < 0.65) {
    return null;
  }
  return cards;
}

/**
 * Extracts link-heavy paragraphs/blocks (e.g. `<p><a href="a.html">A</a><br><a href="b.html">B</a></p>`
 * OR on home/portal pages even 1–2 standalone link blocks!).
 */
function tryExtractLinkBlock(
  el: Element,
  baseUrl: string,
  idPrefix: string,
  onHome: boolean
): NavCardItem[] | null {
  const links = Array.from(el.querySelectorAll('a[href]'));
  const minLinks = onHome ? 1 : 3;
  if (links.length < minLinks) return null;

  const totalTextLen = (el.textContent || '').replace(/\s+/g, ' ').trim().length;
  const linkTextLen = links.reduce(
    (sum, a) => sum + (a.textContent || '').replace(/\s+/g, ' ').trim().length,
    0
  );
  if (totalTextLen === 0) return null;

  const ratio = linkTextLen / totalTextLen;
  const minRatio = onHome ? 0.35 : 0.65;
  if (ratio < minRatio) return null;
  if (onHome && links.length === 1 && totalTextLen > 140) return null;

  const cards: NavCardItem[] = [];
  for (let i = 0; i < links.length; i++) {
    const a = links[i]!;
    const extra =
      links.length === 1
        ? (el.textContent || '')
            .replace(a.textContent || '', '')
            .replace(/^[\s–—:.-]+|[\s–—:.-]+$/g, '')
            .trim()
        : '';
    const card = makeNavCard(a, baseUrl, `${idPrefix}-${i}`, extra);
    if (card) cards.push(card);
  }
  return cards.length >= minLinks ? cards : null;
}

function detectCalloutFromNode(node: Element): CalloutData | null {
  const tag = node.tagName;
  const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;

  if (tag === 'MARQUEE' || tag === 'BLINK') {
    return {
      tone: 'warning',
      title: 'Announcement',
      text,
    };
  }

  if (tag === 'P' && text.length <= 260 && !node.querySelector('a, img, table')) {
    const warnMatch = text.match(
      /^(Wichtig|Achtung|Test|Prüfung|Pruefung|Abgabe|Deadline)\s*[:!-]\s*(.+)$/i
    );
    if (warnMatch?.[1] && warnMatch[2]) {
      return {
        tone: 'warning',
        title: warnMatch[1],
        text: warnMatch[2].trim(),
      };
    }
    const infoMatch = text.match(/^(Hinweis|Merke|Tipp|Note|Info)\s*[:!-]\s*(.+)$/i);
    if (infoMatch?.[1] && infoMatch[2]) {
      return {
        tone: 'info',
        title: infoMatch[1],
        text: infoMatch[2].trim(),
      };
    }
  }

  return null;
}

function groupBlocksIntoSections(blocks: LectureBlock[]): LectureSection[] {
  const sections: LectureSection[] = [];
  let current: LectureSection = {
    id: 'sec-intro',
    heading: null,
    blocks: [],
  };

  for (const blk of blocks) {
    if (blk.type === 'heading' && blk.level === 2) {
      if (current.heading || current.blocks.length > 0) {
        sections.push(current);
      }
      current = {
        id: `sec-${blk.anchorId}`,
        heading: { text: blk.text, anchorId: blk.anchorId, level: blk.level },
        blocks: [],
      };
    } else {
      current.blocks.push(blk);
    }
  }

  if (current.heading || current.blocks.length > 0) {
    sections.push(current);
  }

  return sections;
}

export function isScriptRootPath(pathname: string): boolean {
  return /^\/script(?:\/(?:index\.html?|menu\.html?)?)?$/i.test(pathname);
}

function isFolderIndexPath(pathname: string): boolean {
  return /\/(?:(?:index|menu|inhalt|default|start)\.html?)?$/i.test(pathname);
}

export function isNavigationOnlyDirectory(entries: ApacheEntry[], pathname: string): boolean {
  if (isScriptRootPath(pathname)) return true;
  const downloadableFiles = entries.filter(
    (e) => !e.isDir && !e.isParent && Boolean(getFileMeta(e.href))
  );
  return downloadableFiles.length === 0;
}

export function isNavigationOnlyLecture(
  lecture: StructuredLecture,
  pathname: string
): boolean {
  if (isHomePath(pathname) || lecture.isDynamicApp || lecture.hasForm) return false;
  if (isScriptRootPath(pathname)) return true;
  if (lecture.codeBlockCount > 0) return false;

  const folderIndex = isFolderIndexPath(pathname);

  // Navigation-heavy index/menu page (e.g. /script/mGrundlagen/ with list/table of internal topic links, even with short per-link descriptions or header logo)
  const lowWordsPerLink =
    lecture.internalNavLinkCount > 0 &&
    lecture.nonLinkWordCount / lecture.internalNavLinkCount < 12;
  if (
    lecture.internalNavLinkCount >= 1 &&
    (lecture.nonLinkWordCount < 60 || (folderIndex && lowWordsPerLink)) &&
    lecture.internalNavLinkCount >= lecture.resources.length &&
    (folderIndex || !lecture.hasSubstantialFigure)
  ) {
    return true;
  }

  // Empty / placeholder frameset landing page (e.g. "Bitte links im Menü wählen")
  if (
    !lecture.hasSubstantialFigure &&
    lecture.resources.length === 0 &&
    lecture.dataTableCount === 0 &&
    lecture.nonLinkWordCount < 30 &&
    !lecture.blocks.some(
      (blk) =>
        blk.type === 'navGrid' &&
        blk.items.some((i) => i.isExternal || i.isDynamicApp || Boolean(i.fileMeta))
    )
  ) {
    return true;
  }

  return false;
}

export function parseStructuredLecture(
  sourceDoc: Document,
  baseUrl: string,
  options: { pdfPreview: boolean }
): StructuredLecture {
  const targetDoc = typeof document !== 'undefined' ? document : sourceDoc;
  const workRoot = targetDoc.createElement('div');

  let pathname = '/';
  try {
    pathname = new URL(baseUrl).pathname || '/';
  } catch {
    // keep '/'
  }
  const onHome = isHomePath(pathname);
  const isDynamicApp = isDynamicAppPath(pathname);

  const sourceBody = sourceDoc.body || sourceDoc.documentElement;
  if (sourceBody) {
    for (const child of Array.from(sourceBody.childNodes)) {
      workRoot.appendChild(targetDoc.importNode(child, true));
    }
  }

  const rawMarkdownRoot = workRoot.cloneNode(true) as HTMLDivElement;
  rawMarkdownRoot.querySelectorAll('script, style, noscript').forEach((n) => n.remove());

  workRoot
    .querySelectorAll('script, style, noscript, link[rel="stylesheet"], meta, title')
    .forEach((n) => n.remove());

  // Extract main H1 title (for Hero Card)
  let heroTitle = '';
  const firstH1 = workRoot.querySelector('h1');
  if (firstH1) {
    heroTitle = (firstH1.textContent || '').replace(/\s+/g, ' ').trim();
    const parent = firstH1.parentElement;
    firstH1.remove();
    if (
      parent &&
      parent.tagName === 'CENTER' &&
      !(parent.textContent || '').trim() &&
      !parent.querySelector('img, svg')
    ) {
      parent.remove();
    }
  }
  const title = heroTitle || (sourceDoc.title || 'NW Leonding').replace(/\s+/g, ' ').trim();
  const docTitle = (sourceDoc.title || '').replace(/\s+/g, ' ').trim();
  const subtitle =
    docTitle && docTitle.toLowerCase() !== title.toLowerCase() ? docTitle : '';

  const blocks: LectureBlock[] = [];
  const headings: TocHeading[] = [];
  const allResources: ResourceItem[] = [];
  const seenResourceUrls = new Set<string>();
  const searchItems: SearchItem[] = [];
  const seenSearch = new Set<string>();
  const seenNavUrls = new Set<string>();

  let blockSeq = 0;
  let headingSeq = 0;
  let pendingProseNodes: Node[] = [];
  let proseWordCount = 0;
  let navCardCount = 0;
  let codeBlockCount = 0;
  let figureCount = 0;
  let dataTableCount = 0;

  const registerSearch = (item: SearchItem, key: string) => {
    if (seenSearch.has(key)) return;
    seenSearch.add(key);
    searchItems.push(item);
  };

  const pushNavCards = (items: NavCardItem[]) => {
    const unique = items.filter((item) => {
      const k = `${item.label}|${item.href}`;
      if (seenNavUrls.has(k)) return false;
      seenNavUrls.add(k);
      return true;
    });
    if (unique.length === 0) return;

    navCardCount += unique.length;
    for (const item of unique) {
      if (item.fileMeta && !seenResourceUrls.has(item.href)) {
        seenResourceUrls.add(item.href);
        allResources.push({
          id: `res-nav-${allResources.length}`,
          label: item.label,
          href: item.href,
          filename: extractFilename(item.href),
          meta: item.fileMeta,
        });
      }
      registerSearch(
        {
          id: `navcard-${searchItems.length}`,
          label: item.label,
          kind: item.fileMeta ? 'File' : 'Navigation',
          source: item.fileMeta ? item.fileMeta.label : item.category || 'Page',
          href: item.href,
          isExternal: item.isExternal,
        },
        `a:${item.label.toLowerCase()}:${item.href}`
      );
    }

    // Merge consecutive navGrid blocks so cards sit together in one tidy responsive grid
    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === 'navGrid') {
      prev.items.push(...unique);
      return;
    }

    blocks.push({
      id: `blk-${blockSeq++}`,
      type: 'navGrid',
      items: unique,
    });
  };

  const flushProse = () => {
    if (pendingProseNodes.length === 0) return;
    const meaningful = pendingProseNodes.some(
      (n) =>
        (n.nodeType === Node.TEXT_NODE && Boolean((n.textContent || '').trim())) ||
        n.nodeType === Node.ELEMENT_NODE
    );
    if (!meaningful) {
      pendingProseNodes = [];
      return;
    }

    const proseBox = targetDoc.createElement('div');
    proseBox.className = 'nw-prose-block';
    for (const n of pendingProseNodes) {
      proseBox.appendChild(n);
    }
    pendingProseNodes = [];

    cleanElementTree(proseBox, baseUrl, targetDoc, options.pdfPreview, isDynamicApp);

    const proseText = (proseBox.textContent || '').trim();
    if (proseText) {
      proseWordCount += proseText.split(/\s+/).filter(Boolean).length;
    }

    for (const a of Array.from(proseBox.querySelectorAll('a[href]'))) {
      const href = a.getAttribute('href') || '';
      const label = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!href || !label) continue;
      const meta = getFileMeta(href);
      if (meta && !seenResourceUrls.has(href)) {
        seenResourceUrls.add(href);
        allResources.push({
          id: `res-inline-${allResources.length}`,
          label,
          href,
          filename: extractFilename(href),
          meta,
        });
      }
      registerSearch(
        {
          id: `link-${searchItems.length}`,
          label,
          kind: meta ? 'File' : 'Link',
          source: meta ? meta.label : 'Page',
          href,
          isExternal: isExternalUrl(href, baseUrl),
        },
        `a:${label.toLowerCase()}:${href}`
      );
    }

    for (const tbl of Array.from(proseBox.querySelectorAll('table'))) {
      tbl.classList.add(isFormLayoutTable(tbl) ? 'nw-form-table' : 'nw-layout-table');
    }

    blocks.push({
      id: `blk-${blockSeq++}`,
      type: 'prose',
      node: proseBox,
    });
  };

  // Unwrap structural wrappers (<div> WITH or WITHOUT classes, <main>, <section>, <header>, page-wrapper <table>)
  const topNodes: Node[] = [];
  const hasBlockChildren = (el: Element): boolean =>
    Boolean(
      el.querySelector(
        ':scope > div, :scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > ul, :scope > ol, :scope > table, :scope > pre, :scope > nav, :scope > section, :scope > article, :scope > header, :scope > main, :scope > center, :scope > marquee'
      )
    );

  const flattenTop = (parent: Element) => {
    const significantChildren = Array.from(parent.childNodes).filter(
      (n) =>
        n.nodeType === Node.ELEMENT_NODE ||
        (n.nodeType === Node.TEXT_NODE && Boolean((n.textContent || '').trim()))
    );

    for (const child of Array.from(parent.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tag = el.tagName;

        // Keep <nav> intact so step 2.5 turns it directly into NavCards
        if (tag === 'NAV') {
          topNodes.push(el);
          continue;
        }

        if (
          STRUCTURAL_WRAPPER_TAGS.has(tag) ||
          (tag === 'DIV' && hasBlockChildren(el) && !el.querySelector(':scope > form'))
        ) {
          flattenTop(el);
          continue;
        }

        // Unwrap outer page-wrapper layout tables (common in legacy HTL pages)
        if (tag === 'TABLE') {
          const tbl = el as HTMLTableElement;
          const isOnlyChild = significantChildren.length === 1;
          if (!tryExtractNavTable(tbl, baseUrl, 'probe') && isPageWrapperTable(tbl, isOnlyChild)) {
            for (const row of Array.from(tbl.rows)) {
              for (const cell of Array.from(row.cells)) {
                flattenTop(cell);
              }
            }
            continue;
          }
        }
      }
      topNodes.push(child);
    }
  };
  flattenTop(workRoot);

  for (const node of topNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      if ((node.textContent || '').trim()) {
        pendingProseNodes.push(node);
      }
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;

    const el = node as Element;
    const tag = el.tagName;

    // 1. Headings -> Section Headers + ToC
    if (/^H[1-4]$/.test(tag)) {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      flushProse();
      const rawLevel = Number(tag.slice(1));
      const level = (rawLevel <= 2 ? 2 : rawLevel === 3 ? 3 : 4) as 2 | 3 | 4;
      const anchorId = el.id || createSlug(text, headingSeq++);
      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'heading',
        level,
        text,
        anchorId,
      });
      if (level === 2 || level === 3) {
        headings.push({ id: anchorId, text, level });
      }
      registerSearch(
        {
          id: `heading-${anchorId}`,
          label: text,
          kind: 'Heading',
          source: 'Section',
          headingId: anchorId,
        },
        `h:${text.toLowerCase()}`
      );
      continue;
    }

    // 2. Semantic <nav> -> Interactive Navigation Card Grid
    if (tag === 'NAV') {
      const links = Array.from(el.querySelectorAll('a[href]'));
      if (links.length > 0) {
        flushProse();
        const cards: NavCardItem[] = [];
        for (let i = 0; i < links.length; i++) {
          const card = makeNavCard(links[i]!, baseUrl, `navel-${blockSeq}-${i}`);
          if (card) cards.push(card);
        }
        if (cards.length > 0) {
          pushNavCards(cards);
          continue;
        }
      }
    }

    // 3. Callout / Marquee / Important notice
    const callout = detectCalloutFromNode(el);
    if (callout) {
      flushProse();
      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'callout',
        data: callout,
      });
      continue;
    }

    // 4. Lists -> Download Card Grid OR Flat/Nested Navigation Card Grids
    if (tag === 'UL' || tag === 'OL') {
      const fileItems = tryExtractResourceList(el, baseUrl, `res-${blockSeq}`);
      if (fileItems) {
        flushProse();
        for (const item of fileItems) {
          if (!seenResourceUrls.has(item.href)) {
            seenResourceUrls.add(item.href);
            allResources.push(item);
          }
          registerSearch(
            {
              id: `file-${searchItems.length}`,
              label: item.label,
              kind: 'File',
              source: item.meta.label,
              href: item.href,
            },
            `a:${item.label.toLowerCase()}:${item.href}`
          );
        }
        blocks.push({
          id: `blk-${blockSeq++}`,
          type: 'resources',
          items: fileItems,
        });
        continue;
      }

      const navGroups = tryExtractNavListGroups(el, baseUrl, `nav-${blockSeq}`, onHome);
      if (navGroups) {
        flushProse();
        for (const grp of navGroups) {
          if (grp.heading) {
            const anchorId = createSlug(grp.heading, headingSeq++);
            blocks.push({
              id: `blk-${blockSeq++}`,
              type: 'heading',
              level: 3,
              text: grp.heading,
              anchorId,
            });
            headings.push({ id: anchorId, text: grp.heading, level: 3 });
          }
          pushNavCards(grp.items);
        }
        continue;
      }
    }

    // 5. Link-heavy <p> / <div> / standalone <a> -> Navigation Card Grid
    if (tag === 'A' && el.hasAttribute('href') && onHome) {
      const card = makeNavCard(el, baseUrl, `topa-${blockSeq}`);
      if (card) {
        flushProse();
        pushNavCards([card]);
        continue;
      }
    }

    if (tag === 'P' || tag === 'DIV') {
      const linkCards = tryExtractLinkBlock(el, baseUrl, `pnav-${blockSeq}`, onHome);
      if (linkCards) {
        flushProse();
        pushNavCards(linkCards);
        continue;
      }
    }

    // 6. Code blocks (<pre>) -> Verbatim Preserved Preformatted Code Card
    if (tag === 'PRE') {
      const code = extractPrePlainText(el);
      if (!code.trim()) continue;
      flushProse();
      codeBlockCount++;
      const preNode = sanitizePreElement(el, baseUrl, targetDoc, options.pdfPreview);
      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'code',
        data: {
          code,
          preNode,
          language: detectCodeLanguage(code),
        },
      });
      continue;
    }

    // 7. Tables -> Navigation Card Grid OR Rich Interactive Data Table OR Clean Layout Table
    if (tag === 'TABLE') {
      const tableEl = el as HTMLTableElement;
      flushProse();

      const navCards = tryExtractNavTable(tableEl, baseUrl, `tnav-${blockSeq}`);
      if (navCards) {
        pushNavCards(navCards);
        continue;
      }

      const isData = isDataTableElement(tableEl);
      const isFormTbl = !isData && isFormLayoutTable(tableEl);
      cleanElementTree(tableEl, baseUrl, targetDoc, options.pdfPreview, isDynamicApp);
      tableEl.classList.add(
        isData ? 'nw-data-table' : isFormTbl ? 'nw-form-table' : 'nw-layout-table'
      );

      const headers: string[] = [];
      const rows: RichTableRow[] = [];

      if (isData) {
        dataTableCount++;
        const allTrs = Array.from(tableEl.querySelectorAll('tr'));
        const firstTr = allTrs[0];
        const hasHeaderRow = Boolean(firstTr?.querySelector('th'));

        const buildRichRow = (tr: HTMLTableRowElement): RichTableRow => {
          const cells = Array.from(tr.children).map((cell) => {
            const div = targetDoc.createElement('div');
            div.className = 'nw-table-cell';
            const status = cell.getAttribute('data-nw-status');
            if (status) div.setAttribute('data-nw-status', status);
            while (cell.firstChild) div.appendChild(cell.firstChild);
            return div;
          });
          const searchText = cells
            .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
            .join(' ')
            .toLowerCase();
          return { cells, searchText };
        };

        if (hasHeaderRow && firstTr) {
          headers.push(
            ...Array.from(firstTr.children).map((c) =>
              (c.textContent || '').replace(/\s+/g, ' ').trim()
            )
          );
          for (const tr of allTrs.slice(1)) {
            rows.push(buildRichRow(tr));
          }
        } else {
          for (const tr of allTrs) {
            rows.push(buildRichRow(tr));
          }
        }
      }

      const wrap = targetDoc.createElement('div');
      wrap.className = isData ? 'nw-table-wrap' : 'nw-layout-wrap';
      wrap.appendChild(tableEl);

      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'table',
        data: { headers, rows, isData, htmlNode: wrap },
      });
      continue;
    }

    // 8. Standalone Images & Inline SVGs -> Interactive Figure Cards
    if (tag === 'IMG') {
      const img = el as HTMLImageElement;
      const w = Number(img.getAttribute('width')) || 0;
      const h = Number(img.getAttribute('height')) || 0;
      if (w > 0 && h > 0 && w <= 4 && h <= 4) continue;
      flushProse();
      figureCount++;
      const rawSrc = img.getAttribute('src');
      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'figure',
        data: {
          kind: 'img',
          alt: img.getAttribute('alt') || '',
          src: resolveUrl(rawSrc, baseUrl),
          width: w || undefined,
          height: h || undefined,
        },
      });
      continue;
    }

    if (tag === 'SVG') {
      const svg = el as SVGSVGElement;
      flushProse();
      figureCount++;
      svg.classList.add('nw-diagram-svg');
      blocks.push({
        id: `blk-${blockSeq++}`,
        type: 'figure',
        data: {
          kind: 'svg',
          alt: svg.getAttribute('aria-label') || 'Vector Diagram',
          svgNode: svg,
        },
      });
      continue;
    }

    pendingProseNodes.push(el);
  }

  flushProse();

  // Check <map><area href="..."> image maps
  const mapAreas = Array.from(workRoot.querySelectorAll('area[href]'));
  if (mapAreas.length > 0) {
    const areaCards: NavCardItem[] = [];
    for (let i = 0; i < mapAreas.length; i++) {
      const area = mapAreas[i]!;
      const rawHref = area.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('javascript:')) continue;
      const resolved = resolveUrl(rawHref, baseUrl);
      const label = (
        area.getAttribute('alt') ||
        area.getAttribute('title') ||
        extractFilename(resolved)
      ).trim();
      const ext = isExternalUrl(rawHref, baseUrl);
      const dynamicApp = !ext && isDynamicAppUrl(resolved, baseUrl);
      const meta = getFileMeta(rawHref);
      areaCards.push({
        id: `area-${i}`,
        label,
        href: resolved,
        description: '',
        pathHint: extractPathHint(resolved, ext),
        category: '',
        isExternal: ext,
        isDynamicApp: dynamicApp,
        isDir: !ext && !meta && isDirUrl(rawHref, baseUrl),
        domain: ext ? extractDomain(rawHref, baseUrl) : '',
        fileMeta: meta,
      });
    }
    pushNavCards(areaCards);
  }

  // Homepage safety net: if onHome and links were trapped inside prose/unusual markup with 0 navGrid cards,
  // harvest all unique links from rawMarkdownRoot into a clean Navigation Card Grid!
  if (onHome && navCardCount === 0) {
    const fallbackCards: NavCardItem[] = [];
    for (const a of Array.from(rawMarkdownRoot.querySelectorAll('a[href]'))) {
      const card = makeNavCard(a, baseUrl, `home-fb-${fallbackCards.length}`);
      if (card) fallbackCards.push(card);
    }
    if (fallbackCards.length > 0) {
      pushNavCards(fallbackCards);
    }
  }

  const words = (rawMarkdownRoot.textContent || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(words / 180));

  const nonLinkClone = rawMarkdownRoot.cloneNode(true) as HTMLDivElement;
  nonLinkClone
    .querySelectorAll('a, h1, h2, h3, h4, h5, h6, script, style, noscript')
    .forEach((n) => n.remove());
  const nonLinkWordCount = (nonLinkClone.textContent || '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  let internalNavLinkCount = 0;
  for (const a of Array.from(rawMarkdownRoot.querySelectorAll('a[href]'))) {
    const rawHref = a.getAttribute('href') || '';
    if (isSpaNavigableUrl(rawHref, baseUrl)) {
      internalNavLinkCount++;
    }
  }

  const hasForm = Boolean(rawMarkdownRoot.querySelector('form'));
  const hasSubstantialFigure = blocks.some((blk) => {
    if (blk.type !== 'figure') return false;
    if (blk.data.kind === 'svg') return true;
    const w = blk.data.width || 0;
    const h = blk.data.height || 0;
    // Ignore tiny menu/bullet icons (<= 64px)
    if (w > 0 && h > 0 && w <= 64 && h <= 64) return false;
    return true;
  });

  const isPortal =
    !isDynamicApp &&
    (onHome ||
      (navCardCount >= 3 &&
        proseWordCount < 70 &&
        codeBlockCount === 0 &&
        figureCount === 0 &&
        dataTableCount === 0));

  const pageMode: 'portal' | 'lecture' = isPortal ? 'portal' : 'lecture';

  const isContentPage =
    pageMode === 'lecture' &&
    !onHome &&
    !isDynamicApp &&
    (proseWordCount >= 20 || codeBlockCount > 0 || figureCount > 0 || dataTableCount > 0);

  const sections = groupBlocksIntoSections(blocks);

  return {
    title,
    subtitle,
    eyebrow: isDynamicApp ? 'ABGABEN · PORTAL' : extractEyebrow(baseUrl),
    pageMode,
    isDynamicApp,
    isContentPage,
    hasForm,
    codeBlockCount,
    dataTableCount,
    hasSubstantialFigure,
    internalNavLinkCount,
    nonLinkWordCount,
    readingMinutes,
    wordCount: words,
    blocks,
    sections,
    headings,
    resources: allResources,
    searchItems,
    rawMarkdownRoot,
  };
}
