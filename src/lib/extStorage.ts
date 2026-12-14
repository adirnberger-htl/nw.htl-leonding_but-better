interface StorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}

interface ExtensionStorageArea {
  get(keys: string | Record<string, unknown>, cb?: (items: Record<string, unknown>) => void): Promise<Record<string, unknown>> | void;
  set(items: Record<string, unknown>, cb?: () => void): Promise<void> | void;
  remove(keys: string | string[], cb?: () => void): Promise<void> | void;
}

interface ExtensionBrowser {
  storage?: {
    local?: ExtensionStorageArea;
    onChanged?: {
      addListener(cb: (changes: Record<string, StorageChange>, areaName: string) => void): void;
      removeListener(cb: (changes: Record<string, StorageChange>, areaName: string) => void): void;
    };
  };
  runtime?: {
    lastError?: { message?: string };
  };
}

function getExtApi(): ExtensionBrowser | null {
  const g = globalThis as unknown as { browser?: ExtensionBrowser; chrome?: ExtensionBrowser };
  if (g.browser?.storage?.local) return g.browser;
  if (g.chrome?.storage?.local) return g.chrome;
  return null;
}

export async function storageGet<T extends Record<string, unknown>>(
  keys: string | T
): Promise<Record<string, unknown> | null> {
  const api = getExtApi();
  if (!api?.storage?.local) return null;

  return new Promise((resolve) => {
    try {
      const maybePromise = api.storage!.local!.get(keys, (items) => {
        if (api.runtime?.lastError) {
          resolve(null);
          return;
        }
        resolve(items || {});
      });
      if (maybePromise && typeof (maybePromise as Promise<Record<string, unknown>>).then === 'function') {
        (maybePromise as Promise<Record<string, unknown>>)
          .then((items) => resolve(items || {}))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

export async function storageSet(items: Record<string, unknown>): Promise<boolean> {
  const api = getExtApi();
  if (!api?.storage?.local) return false;

  return new Promise((resolve) => {
    try {
      const maybePromise = api.storage!.local!.set(items, () => {
        resolve(!api.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        (maybePromise as Promise<void>)
          .then(() => resolve(true))
          .catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

export async function storageRemove(key: string): Promise<boolean> {
  const api = getExtApi();
  if (!api?.storage?.local) return false;

  return new Promise((resolve) => {
    try {
      const maybePromise = api.storage!.local!.remove(key, () => {
        resolve(!api.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        (maybePromise as Promise<void>)
          .then(() => resolve(true))
          .catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

export function storageOnChanged(
  listener: (changes: Record<string, StorageChange>, areaName: string) => void
): () => void {
  const api = getExtApi();
  if (!api?.storage?.onChanged) return () => {};
  api.storage.onChanged.addListener(listener);
  return () => api.storage?.onChanged?.removeListener(listener);
}
