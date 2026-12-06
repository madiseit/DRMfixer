import { detectArch } from '../binary/arch';
import type { Deps } from '../deps';
import type { Arch } from '../model';
import { join } from '../paths';
import { compareVersions, isVersionDirName } from '../version';

export interface VersionMatch {
  version: string;
  versionDir: string;
}

export async function findLatestVersionDir(
  deps: Deps,
  parentDir: string,
): Promise<VersionMatch | null> {
  if (!(await deps.fs.exists(parentDir))) {
    return null;
  }

  let entries;
  try {
    entries = await deps.fs.readDir(parentDir);
  } catch {
    return null;
  }

  let bestVersion: string | null = null;
  for (const entry of entries) {
    if (!entry.isDir || !isVersionDirName(entry.name)) {
      continue;
    }
    if (bestVersion === null || compareVersions(entry.name, bestVersion) > 0) {
      bestVersion = entry.name;
    }
  }

  if (bestVersion === null) {
    return null;
  }

  return {
    version: bestVersion,
    versionDir: join(parentDir, bestVersion),
  };
}

export async function readExecutableArch(deps: Deps, exePath: string): Promise<Arch | null> {
  try {
    const bytes = await deps.fs.readFile(exePath);
    return detectArch(bytes);
  } catch {
    return null;
  }
}

export async function isChromiumVersionDir(deps: Deps, dir: string): Promise<boolean> {
  return (
    (await deps.fs.exists(join(dir, 'chrome.dll'))) ||
    (await deps.fs.exists(join(dir, 'msedge.dll')))
  );
}

/** Признаки сборки на Chromium: у форков нет chrome.dll, но есть chrome_elf.dll, icudtl.dat или libcef.dll. */
export async function looksLikeChromium(deps: Deps, dir: string): Promise<boolean> {
  for (const marker of ['chrome.dll', 'msedge.dll', 'chrome_elf.dll', 'libcef.dll', 'icudtl.dat']) {
    if (await deps.fs.exists(join(dir, marker))) return true;
  }
  return false;
}

/**
 * Deterministic 8-char hex FNV-1a hash of a normalized path.
 */
export function hashPath(p: string): string {
  let hash = 0x811c9dc5;
  const lower = p.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    hash ^= lower.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
