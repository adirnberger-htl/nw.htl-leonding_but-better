import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { extractCleanMarkdown } from '@/lib/ai';
import { decodeHtmlBuffer } from '@/lib/fetcher';
import { getFileMeta, isSpaNavigableUrl, resolveLegacyUrl } from '@/lib/fileMeta';
import { isApacheDirectory, parseApacheEntries } from '@/lib/parsers/apache';
import { collectFramesetSpec, isFramesetDocument, parseSidebarMenu } from '@/lib/parsers/frameset';
import { transformLectureDocument } from '@/lib/parsers/lecture';
import { detectCodeLanguage, parseStructuredLecture } from '@/lib/parsers/structuredLecture';
import { flattenTreeNodes, formatNavLabel, parseHtmlDocToTreeNodes } from '@/lib/siteTree';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, 'fixtures');

function parseFixture(name: string): Document {
  const html = fs.readFileSync(path.join(fixturesDir, name), 'utf8');
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('Apache directory parser', () => {
  it('parses classic <pre> Apache directory fixture', () => {
    const doc = parseFixture('index-dir.html');
    expect(isApacheDirectory(doc)).toBe(true);

    const entries = parseApacheEntries(doc, 'https://nw.htl-leonding.ac.at/nw/3bhif/');
    expect(entries).toHaveLength(5);
    expect(entries[0]?.isParent).toBe(true);
    expect(entries[0]?.name).toBe('.. (Parent Directory)');
    expect(entries[1]?.name).toBe('labs/');
    expect(entries[1]?.isDir).toBe(true);

    const pdf = entries.find((e) => e.name === '01_osi_modell.pdf');
    expect(pdf?.size).toBe('1.4M');
    expect(pdf?.resolvedUrl).toBe('https://nw.htl-leonding.ac.at/nw/3bhif/01_osi_modell.pdf');
  });
});

describe('Frameset & sidebar parser', () => {
  it('extracts sidebar and main frames from frameset.html', () => {
    const doc = parseFixture('frameset.html');
    expect(isFramesetDocument(doc)).toBe(true);

    const spec = collectFramesetSpec(doc, 'https://nw.htl-leonding.ac.at/frameset.html');
    expect(spec.sidebarFrame?.name).toBe('menu');
    expect(spec.sidebarFrame?.resolvedUrl).toBe('https://nw.htl-leonding.ac.at/menu.html');
    expect(spec.mainFrame?.name).toBe('main');
    expect(spec.mainFrame?.resolvedUrl).toBe('https://nw.htl-leonding.ac.at/lecture.html');
  });

  it('parses sidebar links and file badges from menu.html', () => {
    const doc = parseFixture('menu.html');
    const parsed = parseSidebarMenu(doc, 'https://nw.htl-leonding.ac.at/menu.html');
    expect(parsed.title).toBe('Netzwerktechnik');
    expect(parsed.items).toHaveLength(6);
    expect(parsed.items[0]?.label).toBe('01 OSI Modell');
    expect(parsed.items[3]?.fileMeta?.isPdf).toBe(true);
    expect(parsed.items[4]?.fileMeta?.label).toBe('ZIP');
  });
});

describe('Lecture HTML sanitizer & enhancer', () => {
  it('cleans legacy attributes, classifies tables, and adds badges/copy buttons', () => {
    const doc = parseFixture('lecture.html');
    const result = transformLectureDocument(doc, 'https://nw.htl-leonding.ac.at/lecture.html', {
      pdfPreview: true,
    });

    expect(result.title).toBe('01 OSI Modell & TCP/IP');
    expect(result.container.querySelector('marquee')).toBeNull();
    expect(result.container.querySelector('[bgcolor]')).toBeNull();
    expect(result.container.querySelector('.nw-table-wrap .nw-data-table')).not.toBeNull();
    expect(result.container.querySelector('.nw-layout-table')).not.toBeNull();
    expect(result.container.querySelector('.nw-badge-pdf')).not.toBeNull();
    expect(result.container.querySelector('.nw-badge-zip')).not.toBeNull();
    expect(result.container.querySelector('.nw-badge-code')?.textContent).toBe('JAVA');
    expect(result.container.querySelector('.nw-preview-btn')).not.toBeNull();
    expect(result.container.querySelector('.nw-code-wrap .nw-copy-btn')).not.toBeNull();
    expect(result.container.querySelector('code.nw-inline-copy')).not.toBeNull();

    const extLink = result.container.querySelector('a[href^="https://de.wikipedia.org"]');
    expect(extLink?.getAttribute('target')).toBe('_blank');
    expect(result.container.querySelector('.nw-ext-host')?.textContent).toBe('de.wikipedia.org ↗');

    // Inline SVG colors remain untouched
    const rect = result.container.querySelector('svg rect');
    expect(rect?.getAttribute('style')).toContain('fill:#ff0000');

    // Clean markdown extraction strips UI chrome
    const md = extractCleanMarkdown(result.container);
    expect(md).toContain('# Netzwerktechnik — Kapitel 1');
    expect(md).toContain('ping -c 4 192.168.1.1');
    expect(md).not.toContain('de.wikipedia.org ↗');
  });
});

describe('Fetcher charset decoding & SPA URL routing', () => {
  it('decodes ISO-8859-1 umlauts when charset header specifies latin1', () => {
    // "Übung" in ISO-8859-1: 0xDC = Ü
    const bytes = new Uint8Array([0xdc, 0x62, 0x75, 0x6e, 0x67]);
    expect(decodeHtmlBuffer(bytes.buffer, 'text/html; charset=iso-8859-1')).toBe('Übung');
  });

  it('distinguishes SPA-navigable URLs from PHP/downloads/external links', () => {
    const base = 'https://nw.htl-leonding.ac.at/script/lecture.html';
    expect(isSpaNavigableUrl('index-dir.html', base)).toBe(true);
    expect(isSpaNavigableUrl('/nw/3bhif/', base)).toBe(true);
    expect(isSpaNavigableUrl('/abgaben/index.php', base)).toBe(false);
    expect(isSpaNavigableUrl('slides.pdf', base)).toBe(false);
    expect(isSpaNavigableUrl('https://de.wikipedia.org/wiki/OSI-Modell', base)).toBe(false);
    expect(getFileMeta('lab.pkt')?.label).toBe('PKT');
  });
});

describe('Structured lecture block parser', () => {
  it('extracts hero title, marquee callout, resource card grid, code block, data table, figures, and ToC', () => {
    const doc = parseFixture('lecture.html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/script/mGrundlagen/lecture.html', {
      pdfPreview: true,
    });

    expect(structured.title).toBe('Netzwerktechnik — Kapitel 1');
    expect(structured.eyebrow).toBe('SCRIPT / MGRUNDLAGEN');
    expect(structured.headings.length).toBeGreaterThanOrEqual(3);
    expect(structured.resources).toHaveLength(3);

    const callout = structured.blocks.find((b) => b.type === 'callout');
    expect(callout?.type === 'callout' && callout.data.text).toContain('Test am Freitag');

    const resourcesBlock = structured.blocks.find((b) => b.type === 'resources');
    expect(resourcesBlock?.type === 'resources' && resourcesBlock.items).toHaveLength(3);

    const codeBlock = structured.blocks.find((b) => b.type === 'code');
    expect(codeBlock?.type === 'code' && codeBlock.data.language).toBe('Shell / CLI');
    expect(detectCodeLanguage('R1(config)# interface gigabitEthernet 0/0.10\nencapsulation dot1Q 10')).toBe('Cisco IOS');

    const tableBlocks = structured.blocks.filter((b) => b.type === 'table');
    expect(tableBlocks.some((b) => b.type === 'table' && b.data.isData && b.data.headers.includes('Layer'))).toBe(true);

    const figureBlocks = structured.blocks.filter((b) => b.type === 'figure');
    expect(figureBlocks.length).toBeGreaterThanOrEqual(3);
    expect(structured.pageMode).toBe('lecture');
    expect(structured.isContentPage).toBe(true);
    expect(structured.sections.length).toBeGreaterThanOrEqual(3);
  });

  it('parses homepage navigation tables & link paragraphs into clickable nav cards and disables Ask AI', () => {
    const doc = parseFixture('home.html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/', {
      pdfPreview: true,
    });

    expect(structured.pageMode).toBe('portal');
    expect(structured.isContentPage).toBe(false);

    const navGrids = structured.blocks.filter((b) => b.type === 'navGrid');
    expect(navGrids.length).toBe(2);

    const firstGrid = navGrids[0];
    expect(firstGrid?.type === 'navGrid' && firstGrid.items).toHaveLength(3);
    if (firstGrid?.type === 'navGrid') {
      expect(firstGrid.items[0]?.label).toBe('01 OSI-Modell & Grundlagen');
      expect(firstGrid.items[0]?.href).toBe('https://nw.htl-leonding.ac.at/lecture.html');
      expect(firstGrid.items[0]?.description).toContain('Packet Tracer');
    }
  });

  it('preserves clickable links inside multi-column data tables', () => {
    const html = `<html><body><h1>Protokolle</h1><p>Eine kurze Erklaerung zu den wichtigsten Netzwerkprotokollen und Standards im Unterricht.</p>
      <table>
        <tr><th>Layer</th><th>Name</th><th>Referenz</th></tr>
        <tr><td>7</td><td>HTTP</td><td><a href="lecture.html" target="main">Details</a></td></tr>
        <tr><td>4</td><td>TCP</td><td><a href="index-dir.html">Archiv</a></td></tr>
      </table></body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/script/proto.html', {
      pdfPreview: true,
    });
    const tableBlock = structured.blocks.find((b) => b.type === 'table');
    expect(tableBlock?.type).toBe('table');
    if (tableBlock?.type === 'table') {
      expect(tableBlock.data.isData).toBe(true);
      const firstRowLink = tableBlock.data.rows[0]?.cells[2]?.querySelector('a[href]');
      expect(firstRowLink?.getAttribute('href')).toBe('https://nw.htl-leonding.ac.at/script/lecture.html');
      expect(firstRowLink?.getAttribute('target')).toBeNull();
    }
  });

  it('unwraps classful <div>/<nav>/outer layout <table> and extracts nested <ul> groups into clickable nav cards', () => {
    const html = `<html><body>
      <div class="page-wrapper">
        <table width="100%"><tr><td>
          <h1>Netzwerktechnik</h1>
          <nav class="main-nav">
            <a href="script/">Skriptum</a>
            <a href="abgaben/index.php">Abgaben</a>
          </nav>
          <ul>
            <li>3BHIF
              <ul>
                <li><a href="3bhif/osi.html">OSI Modell</a></li>
                <li><a href="3bhif/subnet.html">Subnetting</a></li>
              </ul>
            </li>
          </ul>
        </td></tr></table>
      </div>
    </body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/', {
      pdfPreview: true,
    });

    expect(structured.pageMode).toBe('portal');
    expect(structured.isContentPage).toBe(false);
    const allCards = structured.blocks
      .filter((b) => b.type === 'navGrid')
      .flatMap((b) => (b.type === 'navGrid' ? b.items : []));
    const labels = allCards.map((c) => c.label);
    expect(labels).toContain('Skriptum');
    expect(labels).toContain('Abgaben');
    expect(labels).toContain('OSI Modell');
    expect(labels).toContain('Subnetting');
  });

  it('upgrades a minimal homepage with plain text + single link into a clickable nav card', () => {
    const html = `<html><body><h1>NW Leonding</h1><p>Unterlagen im <a href="script/">Netzwerktechnik Skriptum</a></p></body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/', {
      pdfPreview: true,
    });

    expect(structured.pageMode).toBe('portal');
    expect(structured.isContentPage).toBe(false);
    const navGrid = structured.blocks.find((b) => b.type === 'navGrid');
    expect(navGrid?.type).toBe('navGrid');
    if (navGrid?.type === 'navGrid') {
      expect(navGrid.items[0]?.label).toBe('Netzwerktechnik Skriptum');
      expect(navGrid.items[0]?.href).toBe('https://nw.htl-leonding.ac.at/script/');
      expect(navGrid.items[0]?.isDir).toBe(true);
    }
  });

  it('preserves verbatim <pre> ASCII alignment, <br> breaks, <b> emphasis, and highlight colors', () => {
    const html = `<html><body><h1>Subnetting</h1><p>Erklaerung der Netzmaske und Hostbits im Detail.</p>
      <pre>  IP:    192.168.10.<font color="red"><b>0</b></font><br>  Mask:  255.255.255.<b>0</b></pre>
    </body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const structured = parseStructuredLecture(doc, 'https://nw.htl-leonding.ac.at/script/sub.html', {
      pdfPreview: true,
    });

    const codeBlock = structured.blocks.find((b) => b.type === 'code');
    expect(codeBlock?.type).toBe('code');
    if (codeBlock?.type === 'code') {
      expect(codeBlock.data.code).toBe('  IP:    192.168.10.0\n  Mask:  255.255.255.0');
      expect(codeBlock.data.preNode.querySelector('br')).not.toBeNull();
      expect(codeBlock.data.preNode.querySelector('b')?.textContent).toBe('0');
      expect(codeBlock.data.preNode.querySelector('[data-nw-hl="red"]')).not.toBeNull();
    }
  });
});

describe('Global /script/ site tree parser', () => {
  it('parses Apache /script/ index into expandable folder nodes and file nodes', () => {
    const doc = parseFixture('index-dir.html');
    const nodes = parseHtmlDocToTreeNodes(doc, 'https://nw.htl-leonding.ac.at/script/');
    expect(nodes.length).toBe(4); // excludes Parent Directory
    expect(formatNavLabel('mGrundlagen/', true)).toBe('Grundlagen');
    expect(formatNavLabel('01_osi_modell.html', false)).toBe('01 osi modell');
    const labs = nodes.find((n) => n.label === 'labs');
    expect(labs?.kind).toBe('folder');
    expect(labs?.expandable).toBe(true);
    expect(labs?.loaded).toBe(false);
    const pdf = nodes.find((n) => n.label === '01_osi_modell.pdf');
    expect(pdf?.kind).toBe('file');
    expect(pdf?.fileMeta?.isPdf).toBe(true);
  });

  it('parses nested <ul> course navigation into real hierarchical tree groups', () => {
    const html = `<html><body><ul>
      <li>3. Jahrgang
        <ul>
          <li><a href="mGrundlagen/">Grundlagen</a></li>
          <li><a href="mGrundlagen/osi.html">OSI Modell</a></li>
        </ul>
      </li>
    </ul></body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const nodes = parseHtmlDocToTreeNodes(doc, 'https://nw.htl-leonding.ac.at/script/');
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.kind).toBe('group');
    expect(nodes[0]?.label).toBe('3. Jahrgang');
    expect(nodes[0]?.children).toHaveLength(2);
    expect(flattenTreeNodes(nodes)).toHaveLength(2);
  });

  it('repairs malformed Kaser/Abgaben/Zum Login hrefs (http://index.php, http:index.php, //index.php)', () => {
    const base = 'https://nw.htl-leonding.ac.at/script/menu.html';
    expect(resolveLegacyUrl('http://index.php/', base, { contextHint: 'Kaser Abgaben Zum Login' })).toBe(
      'https://nw.htl-leonding.ac.at/abgaben/index.php'
    );
    expect(resolveLegacyUrl('http:index.php', base, { contextHint: 'Kaser Abgaben Zum Login' })).toBe(
      'https://nw.htl-leonding.ac.at/abgaben/index.php'
    );
    expect(resolveLegacyUrl('//index.php', base, { contextHint: 'Abgaben Zum Login' })).toBe(
      'https://nw.htl-leonding.ac.at/abgaben/index.php'
    );
    expect(resolveLegacyUrl('http://nw.htl-leonding.ac.at/abgaben/index.php', base)).toBe(
      'https://nw.htl-leonding.ac.at/abgaben/index.php'
    );

    const html = `<html><body><ul>
      <li>Kaser
        <ul>
          <li>Abgaben
            <ul>
              <li><a href="http://index.php">Zum Login</a></li>
            </ul>
          </li>
        </ul>
      </li>
    </ul></body></html>`;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const nodes = parseHtmlDocToTreeNodes(doc, base);
    const loginNode = nodes[0]?.children[0]?.children[0];
    expect(loginNode?.label).toBe('Zum Login');
    expect(loginNode?.resolvedUrl).toBe('https://nw.htl-leonding.ac.at/abgaben/index.php');
    expect(loginNode?.isExternal).toBe(false);
  });
});
