export interface FileMeta {
  label: string;
  cls: string;
  isPdf: boolean;
}

const FILE_RULES: Array<{ re: RegExp; label: string; cls: string; isPdf?: boolean }> = [
  { re: /\.pdf(?:$|[?#])/i, label: 'PDF', cls: 'nw-badge-pdf', isPdf: true },
  { re: /\.(zip|tar|gz|tgz|7z|rar)(?:$|[?#])/i, label: 'ZIP', cls: 'nw-badge-zip' },
  { re: /\.(docx?|odt|rtf)(?:$|[?#])/i, label: 'DOC', cls: 'nw-badge-doc' },
  { re: /\.(pptx?|odp)(?:$|[?#])/i, label: 'PPT', cls: 'nw-badge-ppt' },
  { re: /\.(xlsx?|ods|csv)(?:$|[?#])/i, label: 'XLS', cls: 'nw-badge-xls' },
  { re: /\.pkt(?:$|[?#])/i, label: 'PKT', cls: 'nw-badge-pkt' },
  { re: /\.pcapng?(?:$|[?#])/i, label: 'PCAP', cls: 'nw-badge-pkt' },
  {
    re: /\.(java|c|cpp|h|hpp|py|js|ts|sh|bash|sql|xml|json|yaml|yml|conf|cfg)(?:$|[?#])/i,
    label: 'CODE',
    cls: 'nw-badge-code',
  },
  { re: /\.(png|jpe?g|gif|webp|svg|bmp)(?:$|[?#])/i, label: 'IMG', cls: 'nw-badge-img' },
  { re: /\.(mp4|webm|mkv|mov|avi)(?:$|[?#])/i, label: 'VID', cls: 'nw-badge-vid' },
  { re: /\.txt(?:$|[?#])/i, label: 'TXT', cls: 'nw-badge-txt' },
];

export function getFileMeta(href: string | null | undefined): FileMeta | null {
  if (!href) return null;
  for (const rule of FILE_RULES) {
    if (rule.re.test(href)) {
      let label = rule.label;
      if (label === 'CODE') {
        const extMatch = href.match(/\.([a-z0-9]+)(?:$|[?#])/i);
        if (extMatch?.[1]) label = extMatch[1].toUpperCase().slice(0, 5);
      }
      return {
        label,
        cls: rule.cls,
        isPdf: Boolean(rule.isPdf),
      };
    }
  }
  return null;
}

const FILE_EXT_HOST_RE = /\.(?:php|html?|htm|pdf|zip|docx?|pptx?|xlsx?|pkt|txt|java|py|sh|c|cpp)$/i;

/**
 * Resolves legacy HTL hrefs safely against `baseUrl` (and optional `<base href>`):
 * - Fixes scheme-without-slashes typos (`http:index.php`, `http:/abgaben/index.php`)
 * - Fixes filename-as-hostname URLs (`http://index.php/`, `//index.php`) back onto the site origin
 * - Routes broken `index.php` under Abgaben/Login context straight to `/abgaben/index.php`
 * - Upgrades same-host `http://` -> `https://` when browsing over HTTPS
 */
export function resolveLegacyUrl(
  rawHref: string | null | undefined,
  baseUrl: string,
  options?: { doc?: Document; contextHint?: string }
): string {
  if (!rawHref) return '';
  let trimmed = rawHref.trim().replace(/\\/g, '/');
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

  let effectiveBase = baseUrl;
  const baseEl = options?.doc?.querySelector('base[href]');
  if (baseEl) {
    const baseHref = baseEl.getAttribute('href')?.trim();
    if (baseHref) {
      try {
        effectiveBase = new URL(baseHref, baseUrl).href;
      } catch {
        // ignore invalid <base>
      }
    }
  }

  // Fix `http:index.php` or `http:/abgaben/index.php` (missing `//`)
  if (/^https?:(?!\/\/)/i.test(trimmed)) {
    const stripped = trimmed.replace(/^https?:\/*/i, '');
    const hint = `${options?.contextHint || ''} ${effectiveBase}`.toLowerCase();
    if (/^index\.php(?:[?#].*)?$/i.test(stripped) && /abgabe|login/i.test(hint)) {
      try {
        const origin = new URL(effectiveBase).origin;
        const suffix = stripped.replace(/^index\.php/i, '');
        return `${origin}/abgaben/index.php${suffix}`;
      } catch {
        return `/abgaben/index.php`;
      }
    }
    trimmed = trimmed.replace(/^https?:/i, '');
  }

  // Fix `http://index.php` / `//index.php` where a filename was written in the host slot
  const hostLikeMatch = trimmed.match(/^(?:https?:)?\/\/([^/?#]+)(\/[^?#]*)?([?#].*)?$/i);
  if (hostLikeMatch?.[1] && FILE_EXT_HOST_RE.test(hostLikeMatch[1])) {
    const fileAsHost = hostLikeMatch[1];
    const restPath = hostLikeMatch[2] && hostLikeMatch[2] !== '/' ? hostLikeMatch[2] : '';
    const suffix = hostLikeMatch[3] || '';
    const hint = `${options?.contextHint || ''} ${effectiveBase}`.toLowerCase();
    if (/^index\.php$/i.test(fileAsHost) && /abgabe|login/i.test(hint)) {
      try {
        const origin = new URL(effectiveBase).origin;
        return `${origin}/abgaben/index.php${suffix}`;
      } catch {
        return `/abgaben/index.php${suffix}`;
      }
    }
    trimmed = `${fileAsHost}${restPath}${suffix}`;
  }

  try {
    const baseObj = new URL(effectiveBase);
    const resolved = new URL(trimmed, baseObj);

    // Secondary guard if URL parser still ended up with a file-extension hostname (e.g. `http://index.php/`)
    if (FILE_EXT_HOST_RE.test(resolved.hostname)) {
      const hint = `${options?.contextHint || ''} ${effectiveBase}`.toLowerCase();
      if (/^index\.php$/i.test(resolved.hostname) && /abgabe|login/i.test(hint)) {
        return `${baseObj.origin}/abgaben/index.php${resolved.search}${resolved.hash}`;
      }
      const fallbackPath =
        resolved.pathname && resolved.pathname !== '/'
          ? `${resolved.hostname}${resolved.pathname}`
          : resolved.hostname;
      return new URL(`${fallbackPath}${resolved.search}${resolved.hash}`, baseObj).href;
    }

    // Keep same-host links on HTTPS when current page is HTTPS
    if (
      baseObj.protocol === 'https:' &&
      resolved.protocol === 'http:' &&
      resolved.hostname.toLowerCase() === baseObj.hostname.toLowerCase()
    ) {
      resolved.protocol = 'https:';
    }

    return resolved.href;
  } catch {
    return trimmed;
  }
}

export function isExternalUrl(href: string | null | undefined, baseUrl: string): boolean {
  if (
    !href ||
    href.startsWith('#') ||
    href.startsWith('javascript:') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:')
  ) {
    return false;
  }
  try {
    const base = new URL(baseUrl);
    const url = new URL(href, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return url.hostname.toLowerCase() !== base.hostname.toLowerCase();
  } catch {
    return false;
  }
}

export function isSafeMediaUrl(url: string | null | undefined, allowPngDataUrl = false): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (allowPngDataUrl && /^data:image\/(png|svg\+xml);base64,/i.test(url)) return true;
  if (allowPngDataUrl && /^data:image\/svg\+xml;utf8,/i.test(url)) return true;
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.href : 'https://nw.htl-leonding.ac.at/');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isDynamicAppPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return /\/abgaben\b/i.test(pathname) || /\.php$/i.test(pathname);
}

export function isDynamicAppUrl(href: string | null | undefined, baseUrl: string): boolean {
  if (
    !href ||
    href.startsWith('#') ||
    href.startsWith('javascript:') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:')
  ) {
    return false;
  }
  try {
    const base = new URL(baseUrl);
    const target = new URL(href, base);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return false;
    if (target.origin !== base.origin) return false;
    return isDynamicAppPath(target.pathname);
  } catch {
    return false;
  }
}

export function isSpaNavigableUrl(href: string | null | undefined, baseUrl: string): boolean {
  if (
    !href ||
    href.startsWith('#') ||
    href.startsWith('javascript:') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:')
  ) {
    return false;
  }
  try {
    const base = new URL(baseUrl);
    const target = new URL(href, base);
    if (target.protocol !== 'http:' && target.protocol !== 'https:') return false;
    if (target.origin !== base.origin) return false;
    // Dynamic PHP submission portal should load natively
    if (isDynamicAppPath(target.pathname)) {
      return false;
    }
    // Non-HTML downloadable files should not be fetched as SPA views
    if (getFileMeta(target.pathname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
