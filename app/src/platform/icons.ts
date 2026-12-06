import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

const iconCache = new Map<string, string | null>();
const pendingRequests = new Map<string, Promise<string | null>>();

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function loadDevIcon(browserId: string): Promise<string | null> {
  const url = `/dev-icons/${encodeURIComponent(browserId)}.png`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function fetchBrowserIcon(
  cacheKey: string,
  exePath?: string,
  browserId?: string,
): Promise<string | null> {
  if (iconCache.has(cacheKey)) {
    return iconCache.get(cacheKey) ?? null;
  }

  const existing = pendingRequests.get(cacheKey);
  if (existing) {
    return existing;
  }

  const req = (async (): Promise<string | null> => {
    try {
      if (isTauri()) {
        if (!exePath) return null;
        const result = await invoke<string | null>('get_exe_icon', {
          path: exePath,
          size: 64,
        });
        return result ?? null;
      }
      if (!browserId) return null;
      return await loadDevIcon(browserId);
    } catch {
      return null;
    }
  })().then((res) => {
    iconCache.set(cacheKey, res);
    pendingRequests.delete(cacheKey);
    return res;
  });

  pendingRequests.set(cacheKey, req);
  return req;
}

export function useBrowserIcon(exePath?: string, browserId?: string): string | undefined {
  const tauri = isTauri();
  const cacheKey = tauri
    ? exePath
      ? `tauri:${exePath}`
      : ''
    : browserId
      ? `dev:${browserId}`
      : '';

  const [iconUrl, setIconUrl] = useState<string | undefined>(() => {
    if (!cacheKey) return undefined;
    return iconCache.get(cacheKey) ?? undefined;
  });

  useEffect(() => {
    if (!cacheKey) {
      setIconUrl(undefined);
      return;
    }

    if (iconCache.has(cacheKey)) {
      setIconUrl(iconCache.get(cacheKey) ?? undefined);
      return;
    }

    let cancelled = false;
    void fetchBrowserIcon(cacheKey, exePath, browserId).then((res) => {
      if (!cancelled) {
        setIconUrl(res ?? undefined);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, exePath, browserId]);

  return iconUrl;
}
