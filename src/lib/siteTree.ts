import { fetchPageDocument } from './fetcher';
import {
  getFileMeta,
  isExternalUrl,
  isSpaNavigableUrl,
  resolveLegacyUrl,
  type FileMeta,
} from './fileMeta';
import { isApacheDirectory, parseApacheEntries } from './parsers/apache';
import {
  collectFramesetSpec,
  harvestLiveFrameMenu,
  isFramesetDocument,
  parseSidebarMenu,
} from './parsers/frameset';

export interface TreeNode {
  id: string;
  label: string;
  href: string;
  resolvedUrl: string;
  kind: 'folder' | 'page' | 'file' | 'group';
  fileMeta: FileMeta | null;
  isExternal: boolean;
  expandable: boolean;
  loaded: boolean;
  children: TreeNode[];
}

export interface SiteTreeResult {
  rootUrl: string;
  title: string;
  nodes: TreeNode[];
  loadedAt: number;
}

const CACHE_KEY = '__nw_site_tree_v4__';
const CACHE_TTL_MS = 15 * 60 * 1000;
const PRELOAD_CONCURRENCY = 4;
const MAX_PRELOAD_MODULES = 20;

/**
 * Turns legacy HTL folder/file names into crisp readable titles:
 * - "mGrundlagen/" -> "Grundlagen"
 * - "01_osi_modell.html" -> "01 OSI Modell"
 * - "tcp-ip_routing.htm" -> "Tcp Ip Routing" (preserves existing mixed case)
 */
export function formatNavLabel(raw: string, isFolder: boolean): string {
  let s = raw.replace(/\/+$/, '').trim();
  if (!isFolder) {
    s = s.replace(/\.(html?|php)$/i, '');
  }
  // Strip HTL module prefix "m" before uppercase letter (e.g. "mGrundlagen" -> "Grundlagen")
  if (isFolder && /^m[A-ZÄÖÜ]/.test(s)) {
    s = s.slice(1);
  }
  // Insert space in camelCase boundaries (e.g. "NetzwerkGrundlagen" -> "Netzwerk Grundlagen")
  s = s.replace(/([a-zäöüß])([A-ZÄÖÜ])/g, '$1 $2');
  s = s.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s || raw;
}

function makeNodeId(url: string, label: string, idx: number): string {
  return `${url}|${label}|${idx}`;
}

/**
 * Parses an HTML menu/navigation or Apache directory document into a TreeNode hierarchy.
 */
export function parseHtmlDocToTreeNodes(doc: Document, baseUrl: string): TreeNode[] {
  const root = doc.body || doc.documentElement;
  if (!root) return [];

  // 1. Apache directory index
  if (isApacheDirectory(doc)) {
    const entries = parseApacheEntries(doc, baseUrl).filter((e) => !e.isParent);
    return entries.map((e, idx) => {
      const meta = e.isDir ? null : getFileMeta(e.href);
      return {
        id: makeNodeId(e.resolvedUrl, e.name, idx),
        label: meta ? e.name : formatNavLabel(e.name, e.isDir),
        href: e.href,
        resolvedUrl: e.resolvedUrl,
        kind: e.isDir ? 'folder' : meta ? 'file' : 'page',
        fileMeta: meta,
        isExternal: false,
        expandable: e.isDir,
        loaded: !e.isDir,
        children: [],
      };
    });
  }

  // 2. Nested <ul>/<ol> lists -> hierarchical groups
  const topLists = Array.from(root.querySelectorAll('ul, ol')).filter(
    (list) => !list.parentElement?.closest('ul, ol')
  );
  const hasNested = topLists.some((l) => Boolean(l.querySelector('ul, ol')));

  if (hasNested) {
    const seen = new Set<string>();
    const parseList = (listEl: Element, prefix: string, parentContext = ''): TreeNode[] => {
      const out: TreeNode[] = [];
      const lis = Array.from(listEl.children).filter((c) => c.tagName === 'LI');
      lis.forEach((li, idx) => {
        const subList = li.querySelector(':scope > ul, :scope > ol');
        const directLink = li.querySelector(
          ':scope > a[href], :scope > b > a[href], :scope > strong > a[href]'
        );
        const clone = li.cloneNode(true) as Element;
        clone.querySelectorAll('ul, ol').forEach((n) => n.remove());
        const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        const nextContext = `${parentContext} ${text}`.trim();

        const children = subList ? parseList(subList, `${prefix}-${idx}`, nextContext) : [];

        if (directLink) {
          const rawHref = (directLink.getAttribute('href') || '').trim();
          if (!rawHref || rawHref.startsWith('javascript:')) return;
          const rawLabel = (directLink.textContent || text).replace(/\s+/g, ' ').trim();
          const resolvedUrl = resolveLegacyUrl(rawHref, baseUrl, {
            doc,
            contextHint: `${nextContext} ${rawLabel}`,
          });
          const key = `${rawLabel}|${resolvedUrl}`;
          if (!rawLabel || seen.has(key)) return;
          seen.add(key);

          const ext = isExternalUrl(resolvedUrl, baseUrl);
          const meta = getFileMeta(resolvedUrl);
          const isDir = !ext && !meta && resolvedUrl.endsWith('/');
          out.push({
            id: `${prefix}-${idx}`,
            label: meta ? rawLabel : formatNavLabel(rawLabel, isDir),
            href: rawHref,
            resolvedUrl,
            kind: children.length > 0 ? 'group' : isDir ? 'folder' : meta ? 'file' : 'page',
            fileMeta: meta,
            isExternal: ext,
            expandable: children.length > 0 || isDir,
            loaded: children.length > 0 || !isDir,
            children,
          });
        } else if (children.length > 0 && text) {
          out.push({
            id: `${prefix}-grp-${idx}`,
            label: text,
            href: '',
            resolvedUrl: '',
            kind: 'group',
            fileMeta: null,
            isExternal: false,
            expandable: true,
            loaded: true,
            children,
          });
        }
      });
      return out;
    };

    const nodes = topLists.flatMap((l, i) => parseList(l, `ul-${i}`));
    if (nodes.length > 0) return nodes;
  }

  // 3. Heading-grouped flat links
  const parsed = parseSidebarMenu(doc, baseUrl);
  if (parsed.items.length === 0) return [];

  const hasSections = parsed.items.some((i) => Boolean(i.section));
  if (!hasSections) {
    return parsed.items.map((item, idx) => {
      const isDir = !item.isExternal && !item.fileMeta && item.resolvedUrl.endsWith('/');
      return {
        id: makeNodeId(item.resolvedUrl, item.label, idx),
        label: item.fileMeta ? item.label : formatNavLabel(item.label, isDir),
        href: item.href,
        resolvedUrl: item.resolvedUrl,
        kind: isDir ? 'folder' : item.fileMeta ? 'file' : 'page',
        fileMeta: item.fileMeta,
        isExternal: item.isExternal,
        expandable: isDir,
        loaded: !isDir,
        children: [],
      };
    });
  }

  const groups = new Map<string, TreeNode[]>();
  const ungrouped: TreeNode[] = [];

  parsed.items.forEach((item, idx) => {
    const isDir = !item.isExternal && !item.fileMeta && item.resolvedUrl.endsWith('/');
    const node: TreeNode = {
      id: makeNodeId(item.resolvedUrl, item.label, idx),
      label: item.fileMeta ? item.label : formatNavLabel(item.label, isDir),
      href: item.href,
      resolvedUrl: item.resolvedUrl,
      kind: isDir ? 'folder' : item.fileMeta ? 'file' : 'page',
      fileMeta: item.fileMeta,
      isExternal: item.isExternal,
      expandable: isDir,
      loaded: !isDir,
      children: [],
    };
    if (item.section) {
      const arr = groups.get(item.section) || [];
      arr.push(node);
      groups.set(item.section, arr);
    } else {
      ungrouped.push(node);
    }
  });

  const result: TreeNode[] = [...ungrouped];
  let gIdx = 0;
  for (const [secTitle, children] of groups.entries()) {
    result.push({
      id: `sec-grp-${gIdx++}`,
      label: secTitle,
      href: '',
      resolvedUrl: '',
      kind: 'group',
      fileMeta: null,
      isExternal: false,
      expandable: true,
      loaded: true,
      children,
    });
  }

  return result;
}

/**
 * Fetches children of a folder or frameset URL live.
 */
export async function fetchTreeChildren(url: string): Promise<TreeNode[]> {
  const page = await fetchPageDocument(url);

  if (isFramesetDocument(page.doc)) {
    const spec = collectFramesetSpec(page.doc, page.url);
    const menuUrl = spec.sidebarFrame?.resolvedUrl || spec.topFrame?.resolvedUrl;
    if (menuUrl && menuUrl !== 'about:blank') {
      const menuPage = await fetchPageDocument(menuUrl);
      let nodes = parseHtmlDocToTreeNodes(menuPage.doc, menuPage.url);
      if (nodes.length === 0 && menuPage.doc.querySelector('script')) {
        const harvested = await harvestLiveFrameMenu(menuPage.url);
        nodes = harvested.items.map((item, idx) => {
          const isDir = !item.isExternal && !item.fileMeta && item.resolvedUrl.endsWith('/');
          return {
            id: makeNodeId(item.resolvedUrl, item.label, idx),
            label: item.fileMeta ? item.label : formatNavLabel(item.label, isDir),
            href: item.href,
            resolvedUrl: item.resolvedUrl,
            kind: isDir ? 'folder' : item.fileMeta ? 'file' : 'page',
            fileMeta: item.fileMeta,
            isExternal: item.isExternal,
            expandable: isDir,
            loaded: !isDir,
            children: [],
          };
        });
      }
      return nodes;
    }
  }

  return parseHtmlDocToTreeNodes(page.doc, page.url);
}

/**
 * Preloads direct children of top-level module folders in parallel (capped concurrency)
 * so every topic is visible and 1 click away without hunting through collapsed folders.
 */
async function preloadTopFolders(nodes: TreeNode[]): Promise<void> {
  const targets = nodes
    .filter((n) => n.kind === 'folder' && n.expandable && !n.loaded && Boolean(n.resolvedUrl))
    .slice(0, MAX_PRELOAD_MODULES);

  if (targets.length === 0) return;

  let cursor = 0;
  const worker = async () => {
    while (cursor < targets.length) {
      const idx = cursor++;
      const node = targets[idx];
      if (!node) break;
      try {
        const children = await fetchTreeChildren(node.resolvedUrl);
        node.children = children;
        node.loaded = true;
        // If a folder contains only 1 nested subfolder/index, keep clean structure
        if (children.length === 0) {
          node.expandable = false;
        }
      } catch {
        node.loaded = true;
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(PRELOAD_CONCURRENCY, targets.length) },
    () => worker()
  );
  await Promise.all(workers);
}

function readTreeCache(rootUrl: string): SiteTreeResult | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SiteTreeResult;
    if (
      parsed.rootUrl === rootUrl &&
      Array.isArray(parsed.nodes) &&
      parsed.nodes.length > 0 &&
      Date.now() - parsed.loadedAt < CACHE_TTL_MS
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeTreeCache(result: SiteTreeResult): void {
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage errors
  }
}

/**
 * Loads the canonical site navigation tree from `<origin>/script/` AND preloads
 * level-2 module topics so every topic is 1 click away (cached in sessionStorage).
 */
export async function loadGlobalScriptTree(
  origin: string,
  forceRefresh = false
): Promise<SiteTreeResult | null> {
  const rootUrl = `${origin.replace(/\/+$/, '')}/script/`;

  if (!forceRefresh) {
    const cached = readTreeCache(rootUrl);
    if (cached) return cached;
  }

  try {
    const nodes = await fetchTreeChildren(rootUrl);
    if (nodes.length === 0) return null;

    await preloadTopFolders(nodes);

    const result: SiteTreeResult = {
      rootUrl,
      title: 'Topics',
      nodes,
      loadedAt: Date.now(),
    };
    writeTreeCache(result);
    return result;
  } catch {
    return null;
  }
}

function normalizeTreePathname(p: string): string {
  const cleaned = p.replace(/\/+$/, '').toLowerCase();
  return cleaned || '/';
}

function nodeMatchesFocusPath(node: TreeNode, normFocus: string): boolean {
  if (!node.resolvedUrl) return false;
  try {
    const nodePath = normalizeTreePathname(new URL(node.resolvedUrl).pathname);
    if (nodePath === '/' || nodePath === '/script') return false;
    return normFocus === nodePath || normFocus.startsWith(`${nodePath}/`);
  } catch {
    return false;
  }
}

function findDeepestMatchingContainer(nodes: TreeNode[], normFocus: string): TreeNode | null {
  for (const node of nodes) {
    if (nodeMatchesFocusPath(node, normFocus)) {
      const deeper = findDeepestMatchingContainer(node.children, normFocus);
      return deeper || node;
    }
    const nested = findDeepestMatchingContainer(node.children, normFocus);
    if (nested) return nested;
  }
  return null;
}

function isDefaultGrundlagenNode(node: TreeNode): boolean {
  return /grundlagen/i.test(node.label) || /\/m?grundlagen(\/|$)/i.test(node.resolvedUrl);
}

async function findFirstSelectablePage(
  container: TreeNode,
  baseUrl: string,
  depth = 0
): Promise<string | null> {
  if (!container.loaded && container.resolvedUrl && depth <= 2) {
    try {
      const children = await fetchTreeChildren(container.resolvedUrl);
      container.children = children;
      container.loaded = true;
    } catch {
      container.loaded = true;
    }
  }

  for (const child of container.children) {
    if (
      child.kind === 'page' &&
      !child.isExternal &&
      child.resolvedUrl &&
      isSpaNavigableUrl(child.resolvedUrl, baseUrl)
    ) {
      return child.resolvedUrl;
    }
    if ((child.kind === 'folder' || child.kind === 'group') && depth < 2) {
      const nested = await findFirstSelectablePage(child, baseUrl, depth + 1);
      if (nested) return nested;
    }
  }

  return null;
}

/**
 * Resolves the very top selectable topic file inside the folder matching `focusPathname`
 * (or inside `Grundlagen` / first folder when on `/script/` root).
 */
export async function resolveFirstTopicFileUrl(
  nodes: TreeNode[],
  focusPathname: string,
  baseUrl: string
): Promise<string | null> {
  if (nodes.length === 0) return null;

  const normFocus = normalizeTreePathname(focusPathname);
  let targetContainer: TreeNode | null = null;

  if (normFocus !== '/' && normFocus !== '/script') {
    targetContainer = findDeepestMatchingContainer(nodes, normFocus);
  }

  if (!targetContainer) {
    targetContainer =
      nodes.find((n) => n.expandable && isDefaultGrundlagenNode(n)) ||
      nodes.find((n) => n.expandable) ||
      null;
  }

  if (!targetContainer) return null;
  return findFirstSelectablePage(targetContainer, baseUrl, 0);
}

export function flattenTreeNodes(nodes: TreeNode[], acc: TreeNode[] = []): TreeNode[] {
  for (const node of nodes) {
    if (node.resolvedUrl) acc.push(node);
    if (node.children.length > 0) flattenTreeNodes(node.children, acc);
  }
  return acc;
}
