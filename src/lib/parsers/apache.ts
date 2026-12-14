export interface ApacheEntry {
  name: string;
  href: string;
  resolvedUrl: string;
  isParent: boolean;
  isDir: boolean;
  date: string;
  size: string;
}

export function isApacheDirectory(doc: Document): boolean {
  const title = (doc.title || '').trim();
  const h1 = doc.querySelector('h1');
  const h1Text = h1 ? (h1.textContent || '').trim() : '';
  const looksLikeIndex = /^Index of \//i.test(title) || /^Index of \//i.test(h1Text);
  if (!looksLikeIndex) return false;
  return Boolean(doc.querySelector('pre a[href], table a[href]'));
}

export function parseApacheEntries(root: Document | Element, baseUrl: string): ApacheEntry[] {
  const entries: ApacheEntry[] = [];
  const seen = new Set<string>();

  const toResolved = (href: string): string => {
    try {
      return new URL(href, baseUrl).href;
    } catch {
      return href;
    }
  };

  // Case 1: Table-based FancyIndexing
  const table = root.querySelector('table');
  if (table && table.querySelectorAll('tr').length >= 2) {
    for (const tr of Array.from(table.querySelectorAll('tr'))) {
      const a = tr.querySelector('a[href]');
      if (!a) continue;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('?C=')) continue;
      const name = (a.textContent || '').trim();
      if (!name || seen.has(href)) continue;
      seen.add(href);

      const cells = Array.from(tr.querySelectorAll('td')).map((c) => (c.textContent || '').trim());
      const isParent = /parent directory/i.test(name) || href === '../';
      const isDir = isParent || href.endsWith('/');
      const date = cells.find((c) => /\d{4}-\d{2}-\d{2}|\d{2}-[A-Za-z]{3}-\d{4}/.test(c)) || '';
      const size =
        cells.find((c) => /^(\d+(\.\d+)?\s*[KMGT]?|-)$/.test(c) && c !== name) ||
        (isDir ? '—' : '');
      entries.push({
        name: isParent ? '.. (Parent Directory)' : name,
        href,
        resolvedUrl: toResolved(href),
        isParent,
        isDir,
        date,
        size,
      });
    }
    if (entries.length > 0) return sortEntries(entries);
  }

  // Case 2: Classic <pre> index listing
  const pre = root.querySelector('pre');
  if (pre) {
    for (const a of Array.from(pre.querySelectorAll('a[href]'))) {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('?C=')) continue;
      const name = (a.textContent || '').trim();
      if (!name || seen.has(href)) continue;
      seen.add(href);

      const isParent = /parent directory/i.test(name) || href === '../';
      const isDir = isParent || href.endsWith('/');
      let date = '';
      let size = isDir ? '—' : '';

      const nextText =
        a.nextSibling && a.nextSibling.nodeType === Node.TEXT_NODE
          ? ((a.nextSibling.textContent || '').split('\n')[0] || '').trim()
          : '';
      if (nextText) {
        const m = nextText.match(
          /(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}|\d{2}-[A-Za-z]{3}-\d{4}\s+\d{2}:\d{2})\s+([^\s]+)/
        );
        if (m?.[1] && m?.[2]) {
          date = m[1];
          size = m[2] === '-' ? '—' : m[2];
        }
      }
      entries.push({
        name: isParent ? '.. (Parent Directory)' : name,
        href,
        resolvedUrl: toResolved(href),
        isParent,
        isDir,
        date,
        size,
      });
    }
  }

  return sortEntries(entries);
}

function sortEntries(entries: ApacheEntry[]): ApacheEntry[] {
  return [...entries].sort((a, b) => {
    if (a.isParent !== b.isParent) return a.isParent ? -1 : 1;
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  });
}
