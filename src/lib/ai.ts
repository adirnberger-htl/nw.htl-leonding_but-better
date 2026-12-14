import { storageSet } from './extStorage';

export type AiProvider = 'claude' | 'gemini' | 'copy';

export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function extractCleanMarkdown(root: Element | null): string {
  if (!root) return '';
  const clone = root.cloneNode(true) as Element;
  clone
    .querySelectorAll(
      '.nw-home-shortcuts, .nw-copy-btn, .nw-preview-btn, .nw-file-badge, .nw-ext-host, script, style, noscript'
    )
    .forEach((n) => n.remove());

  const lines: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent || '').replace(/\s+/g, ' ');
      if (t.trim()) lines.push(t);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName;

    if (/^H[1-6]$/.test(tag)) {
      const level = Number(tag.slice(1));
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) lines.push(`\n${'#'.repeat(level)} ${txt}\n`);
      return;
    }
    if (tag === 'PRE') {
      const code = (el.textContent || '').replace(/^\n+|\n+$/g, '');
      if (code.trim()) lines.push(`\n\`\`\`\n${code}\n\`\`\`\n`);
      return;
    }
    if (tag === 'TABLE') {
      const rows = Array.from(el.querySelectorAll('tr'));
      if (rows.length) {
        lines.push('\n');
        rows.forEach((tr, rIdx) => {
          const cells = Array.from(tr.children)
            .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
            .filter((c) => c !== '');
          if (!cells.length) return;
          lines.push(`| ${cells.join(' | ')} |\n`);
          if (rIdx === 0 && tr.querySelector('th')) {
            lines.push(`| ${cells.map(() => '---').join(' | ')} |\n`);
          }
        });
        lines.push('\n');
      }
      return;
    }
    if (tag === 'LI') {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) lines.push(`- ${txt}\n`);
      return;
    }
    if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE') {
      const before = lines.length;
      Array.from(el.childNodes).forEach(walk);
      if (lines.length > before) lines.push('\n');
      return;
    }
    if (tag === 'BR') {
      lines.push('\n');
      return;
    }
    if (tag === 'IMG') {
      const alt = (el.getAttribute('alt') || '').trim();
      if (alt) lines.push(`[Image: ${alt}]`);
      return;
    }
    Array.from(el.childNodes).forEach(walk);
  };

  walk(clone);
  return lines
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildAiPrompt(
  title: string,
  url: string,
  contentRoot: Element | null,
  maxContentChars = 24000
): string {
  let content = extractCleanMarkdown(contentRoot);
  let truncatedNote = '';
  if (content.length > maxContentChars) {
    content = content.slice(0, maxContentChars).trimEnd() + '\n…[truncated]';
    truncatedNote = '\n(Note: Long page truncated to fit prompt; full text is also copied to clipboard.)';
  }
  return [
    'I am studying this HTL Leonding (Netzwerktechnik) page. Read the page context below and confirm briefly in one short sentence that you are ready to answer my questions about it.',
    '',
    `Title: ${title}`,
    `URL: ${url}`,
    '',
    '--- PAGE CONTENT ---',
    content,
    '--- END PAGE CONTENT ---',
    truncatedNote,
  ]
    .filter((line, idx, arr) => !(idx === arr.length - 1 && line === ''))
    .join('\n');
}

export async function storePendingAiPrompt(
  provider: 'claude' | 'gemini',
  prompt: string
): Promise<void> {
  const payload = { provider, prompt, ts: Date.now() };
  await storageSet({ nwPendingAiPrompt: payload });
}

export async function launchAskAi(
  provider: AiProvider,
  title: string,
  url: string,
  contentRoot: Element | null
): Promise<string> {
  const fullPrompt = buildAiPrompt(title, url, contentRoot, 24000);
  copyText(fullPrompt).catch(() => {});

  if (provider === 'claude') {
    await storePendingAiPrompt('claude', fullPrompt);
    window.open('https://claude.ai/new', '_blank', 'noopener,noreferrer');
    return 'Opening Claude & sending page context…';
  }

  if (provider === 'gemini') {
    await storePendingAiPrompt('gemini', fullPrompt);
    window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
    return 'Opening Gemini & sending page context…';
  }

  return 'Page context copied to clipboard';
}
