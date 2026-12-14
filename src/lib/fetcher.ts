import { isApacheDirectory } from './parsers/apache';
import { isFramesetDocument } from './parsers/frameset';

export type PageKind = 'lecture' | 'dir' | 'frameset';

export interface FetchedPage {
  url: string;
  kind: PageKind;
  doc: Document;
}

export function detectCharset(contentType: string, bytes: Uint8Array): string {
  const headerMatch = contentType.match(/charset=([^\s;]+)/i);
  if (headerMatch?.[1]) return headerMatch[1].replace(/['"]/g, '').toLowerCase();

  // Sniff first 2KB in ASCII for <meta charset=...> or http-equiv content-type
  const headSlice = bytes.subarray(0, Math.min(bytes.length, 2048));
  let ascii = '';
  for (let i = 0; i < headSlice.length; i++) {
    ascii += String.fromCharCode(headSlice[i] ?? 0);
  }
  const metaMatch =
    ascii.match(/<meta[^>]+charset=["']?\s*([a-z0-9_-]+)/i) ||
    ascii.match(/content=["'][^"']*charset=([a-z0-9_-]+)/i);
  if (metaMatch?.[1]) return metaMatch[1].toLowerCase();

  return 'utf-8';
}

export function decodeHtmlBuffer(buffer: ArrayBuffer, contentType = ''): string {
  const bytes = new Uint8Array(buffer);
  const charset = detectCharset(contentType, bytes);
  try {
    return new TextDecoder(charset, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

export function classifyDocument(doc: Document): PageKind {
  if (isFramesetDocument(doc)) return 'frameset';
  if (isApacheDirectory(doc)) return 'dir';
  return 'lecture';
}

export async function fetchPageDocument(url: string): Promise<FetchedPage> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${url}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (
    contentType &&
    !/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)
  ) {
    throw new Error(`NON_HTML:${contentType}`);
  }
  const buffer = await response.arrayBuffer();
  const html = decodeHtmlBuffer(buffer, contentType);
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const finalUrl = response.url || url;

  return {
    url: finalUrl,
    kind: classifyDocument(doc),
    doc,
  };
}
