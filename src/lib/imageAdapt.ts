import type { ResolvedTheme } from './prefs';

export interface DarkAdaptResult {
  kind: 'spacer' | 'dark-native' | 'recolored' | 'color-soft';
  dataUrl: string | null;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(h + 1 / 3), hue2rgb(h), hue2rgb(h - 1 / 3)];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pixel-accurate dark-mode recoloring for diagrams & Cisco Packet Tracer screenshots:
 * - Neutral white/gray canvas -> dark obsidian (#121316)
 * - Neutral black text/cables -> crisp off-white (#e8e9ef)
 * - Bright yellow/pastel grouping zones -> dark slate-indigo surface
 * - Vibrant icons (Cisco blue routers, green/red dots) -> preserve true hue & shading
 */
export function buildDarkAdaptedDataUrl(img: HTMLImageElement): DarkAdaptResult {
  const nw = img.naturalWidth || img.width || 0;
  const nh = img.naturalHeight || img.height || 0;
  if (nw <= 4 || nh <= 4) return { kind: 'spacer', dataUrl: null };

  const probeSize = 24;
  const probe = document.createElement('canvas');
  probe.width = probeSize;
  probe.height = probeSize;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  if (!pctx) return { kind: 'color-soft', dataUrl: null };

  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, probeSize, probeSize);
  pctx.drawImage(img, 0, 0, probeSize, probeSize);
  const pdata = pctx.getImageData(0, 0, probeSize, probeSize).data;

  let borderLum = 0;
  let borderCount = 0;
  let totalLum = 0;
  for (let y = 0; y < probeSize; y++) {
    for (let x = 0; x < probeSize; x++) {
      const idx = (y * probeSize + x) * 4;
      const lum =
        (0.299 * (pdata[idx] ?? 0) + 0.587 * (pdata[idx + 1] ?? 0) + 0.114 * (pdata[idx + 2] ?? 0)) /
        255;
      totalLum += lum;
      if (x === 0 || y === 0 || x === probeSize - 1 || y === probeSize - 1) {
        borderLum += lum;
        borderCount++;
      }
    }
  }
  const avgBorder = borderLum / borderCount;
  const avgTotal = totalLum / (probeSize * probeSize);
  if (avgBorder < 0.46 && avgTotal < 0.5) {
    return { kind: 'dark-native', dataUrl: null };
  }

  const maxDim = 2200;
  const scale = Math.min(1, maxDim / Math.max(nw, nh));
  const cw = Math.max(1, Math.round(nw * scale));
  const ch = Math.max(1, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { kind: 'color-soft', dataUrl: null };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);

  const imgData = ctx.getImageData(0, 0, cw, ch);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = (d[i] ?? 0) / 255;
    const g = (d[i + 1] ?? 0) / 255;
    const b = (d[i + 2] ?? 0) / 255;

    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const chroma = max - min;
    const l = (max + min) * 0.5;
    const Y = 0.299 * r + 0.587 * g + 0.114 * b;

    const lN = 0.074 + 0.846 * Math.pow(1 - Y, 1.12);
    const nr = lN * 0.98;
    const ng = lN * 0.99;
    const nb = lN * 1.02 > 1 ? 1 : lN * 1.02;

    if (chroma < 0.03) {
      d[i] = Math.round(nr * 255);
      d[i + 1] = Math.round(ng * 255);
      d[i + 2] = Math.round(nb * 255);
      d[i + 3] = 255;
      continue;
    }

    let h = 0;
    if (max === r) h = ((g - b) / chroma + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / chroma + 2) / 6;
    else h = ((r - g) / chroma + 4) / 6;
    const denom = 1 - Math.abs(2 * l - 1);
    const s = denom > 0.0001 ? chroma / denom : 0;

    const bgFillWeight = smoothstep(0.72, 0.84, Y);

    let lIcon: number;
    if (l <= 0.32) {
      lIcon = 0.42 + (l / 0.32) * 0.1;
    } else {
      lIcon = 0.52 + ((Math.min(l, 0.84) - 0.32) / 0.52) * 0.16;
    }
    const sIcon = Math.min(s * 0.9, 0.8);
    const [ir, ig, ib] = hslToRgb(h, sIcon, lIcon);

    const yellowWeight = smoothstep(0.095, 0.125, h) * (1 - smoothstep(0.2, 0.24, h));
    const lZone = 0.145 + (1 - Math.min(Y, 1)) * 0.22;
    const [zrTrue, zgTrue, zbTrue] = hslToRgb(h, Math.min(s * 0.34, 0.3), lZone);
    const [zrSlate, zgSlate, zbSlate] = hslToRgb(0.635, 0.24, lZone);
    const zr = zrTrue + (zrSlate - zrTrue) * yellowWeight;
    const zg = zgTrue + (zgSlate - zgTrue) * yellowWeight;
    const zb = zbTrue + (zbSlate - zbTrue) * yellowWeight;

    const cr = ir + (zr - ir) * bgFillWeight;
    const cg = ig + (zg - ig) * bgFillWeight;
    const cb = ib + (zb - ib) * bgFillWeight;

    const w = smoothstep(0.05, 0.2, chroma);
    d[i] = Math.round(Math.max(0, Math.min(1, nr + (cr - nr) * w)) * 255);
    d[i + 1] = Math.round(Math.max(0, Math.min(1, ng + (cg - ng) * w)) * 255);
    d[i + 2] = Math.round(Math.max(0, Math.min(1, nb + (cb - nb) * w)) * 255);
    d[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return { kind: 'recolored', dataUrl: canvas.toDataURL('image/png') };
}

export function enhanceImagesInRoot(
  root: ParentNode,
  getTheme: () => ResolvedTheme
): void {
  root.querySelectorAll('img').forEach((img) => {
    if (img.dataset.nwImgEnhanced) return;
    img.dataset.nwImgEnhanced = '1';

    const processImg = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w > 0 && h > 0 && w <= 4 && h <= 4) {
        img.classList.add('nw-spacer-img');
        return;
      }

      const origSrc = img.src;
      try {
        const result = buildDarkAdaptedDataUrl(img);
        if (result.kind === 'recolored' && result.dataUrl) {
          img.dataset.nwOrigSrc = origSrc;
          img.dataset.nwDarkSrc = result.dataUrl;
          img.classList.add('nw-img-recolored');
          if (getTheme() !== 'light') {
            img.src = result.dataUrl;
          }
        } else if (result.kind === 'dark-native') {
          img.classList.add('nw-img-dark-native');
        } else {
          img.classList.add('nw-img-color-soft');
        }
      } catch {
        img.classList.add('nw-img-color-soft');
      }

      if (w >= 40 || h >= 40) {
        img.classList.add('nw-diagram-img');
      }
      if (w >= 140) {
        img.classList.add('nw-zoomable');
      }
    };

    if (img.complete && img.naturalWidth > 0) processImg();
    else img.addEventListener('load', processImg, { once: true });
  });

  root.querySelectorAll('svg').forEach((svg) => {
    if (svg.closest('.nw-copy-btn, .nw-preview-btn')) return;
    const rect = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 0, height: 0 };
    const w = Number(svg.getAttribute('width')) || rect.width || 0;
    const h = Number(svg.getAttribute('height')) || rect.height || 0;
    if (w >= 40 || h >= 40) {
      svg.classList.add('nw-diagram-svg');
    }
  });
}

export function syncAdaptedImages(root: ParentNode | null, resolvedTheme: ResolvedTheme): void {
  if (!root) return;
  root.querySelectorAll<HTMLImageElement>('img.nw-img-recolored').forEach((img) => {
    const targetSrc = resolvedTheme === 'dark' ? img.dataset.nwDarkSrc : img.dataset.nwOrigSrc;
    if (targetSrc && img.src !== targetSrc) {
      img.src = targetSrc;
    }
  });
}
