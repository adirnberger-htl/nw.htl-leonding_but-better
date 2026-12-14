import { storageGet, storageOnChanged, storageSet } from './extStorage';

export type ThemeMode = 'system' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';
export type ReadingWidth = 'default' | 'wide';

export interface Prefs {
  enabled: boolean;
  theme: ThemeMode;
  width: ReadingWidth;
  pdfPreview: boolean;
}

export const STORAGE_KEY = '__nw_modern_prefs__';

export const DEFAULT_PREFS: Prefs = {
  enabled: true,
  theme: 'system',
  width: 'default',
  pdfPreview: true,
};

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'dark' || mode === 'light') return mode;
  return typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function readCachedPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeCachedPrefs(prefs: Prefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in sandboxed frames
  }
}

export function applyRootAttributes(prefs: Prefs, doc: Document = document): void {
  const root = doc.documentElement;
  if (!root) return;

  if (!prefs.enabled) {
    root.removeAttribute('data-nw-modern');
    root.removeAttribute('data-nw-theme');
    root.removeAttribute('data-nw-width');
    root.removeAttribute('data-nw-ready');
    return;
  }

  root.setAttribute('data-nw-modern', 'on');
  root.setAttribute('data-nw-theme', resolveTheme(prefs.theme));
  root.setAttribute('data-nw-width', prefs.width === 'wide' ? 'wide' : 'default');
}

export async function loadPrefs(): Promise<Prefs> {
  const fallback = readCachedPrefs();
  const stored = await storageGet({ ...DEFAULT_PREFS });
  if (!stored) return fallback;
  const merged: Prefs = { ...DEFAULT_PREFS, ...(stored as Partial<Prefs>) };
  writeCachedPrefs(merged);
  return merged;
}

export async function savePrefs(partial: Partial<Prefs>): Promise<Prefs> {
  const next: Prefs = { ...readCachedPrefs(), ...partial };
  writeCachedPrefs(next);
  await storageSet({ ...next });
  return next;
}

export function subscribePrefs(onChange: (prefs: Prefs) => void): () => void {
  return storageOnChanged((changes, areaName) => {
    if (areaName !== 'local') return;
    const keys: (keyof Prefs)[] = ['enabled', 'theme', 'width', 'pdfPreview'];
    if (!keys.some((k) => k in changes)) return;
    const updated = readCachedPrefs();
    for (const key of keys) {
      const change = changes[key];
      if (change && change.newValue !== undefined) {
        (updated as unknown as Record<string, unknown>)[key] = change.newValue;
      }
    }
    writeCachedPrefs(updated);
    onChange(updated);
  });
}
