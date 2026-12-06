import { detectArch } from './binary/arch';
import type { Deps, DirEntry } from './deps';
import type { Arch, Browser, CdmPackage } from './model';
import { WidevineManifestSchema } from './model';
import { getCachedInspection, libraryKey, storeInspection } from './libcache';
import { join, normalize } from './paths';
import { verifySignature } from './signature';
import { compareVersions, isVersionDirName, parseVersion } from './version';

function osName(platform: Deps['env']['platform']): 'win' | 'mac' | 'linux' {
  if (platform === 'windows') return 'win';
  if (platform === 'macos') return 'mac';
  return 'linux';
}

function libraryName(platform: Deps['env']['platform']): string {
  if (platform === 'windows') return 'widevinecdm.dll';
  if (platform === 'macos') return 'libwidevinecdm.dylib';
  return 'libwidevinecdm.so';
}

function normalizeManifestArch(value: string): Arch | null {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (['x64', 'amd64', 'x8664', 'win64', 'winx64', 'macx64', 'linuxx64'].includes(normalized))
    return 'x64';
  if (['x86', 'i386', 'i686', 'ia32', 'win32', 'winx86', 'linuxx86'].includes(normalized))
    return 'x86';
  if (['arm64', 'aarch64', 'winarm64', 'macarm64', 'linuxarm64'].includes(normalized))
    return 'arm64';
  return null;
}

export async function readCdmPackage(
  deps: Deps,
  root: string,
  source: CdmPackage['source'],
): Promise<CdmPackage | null> {
  const manifestPath = join(root, 'manifest.json');
  if (!(await deps.fs.exists(manifestPath))) return null;

  try {
    const parsed = WidevineManifestSchema.safeParse(
      JSON.parse(await deps.fs.readText(manifestPath)),
    );
    if (!parsed.success || parseVersion(parsed.data.version) === null) return null;

    const currentOs = osName(deps.env.platform);
    const archPaths: Partial<Record<Arch, string>> = {};
    for (const platform of parsed.data.platforms) {
      if (platform.os !== currentOs) continue;
      const arch = normalizeManifestArch(platform.arch);
      if (arch) {
        archPaths[arch] = source.kind === 'gecko-gmp' ? '.' : platform.sub_package_path;
      }
    }

    return {
      root,
      version: parsed.data.version,
      archPaths,
      source,
    };
  } catch {
    return null;
  }
}

export async function validateCdmPackage(
  deps: Deps,
  pkg: CdmPackage,
  arch: Arch,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const subPackagePath = pkg.archPaths[arch];
  if (!subPackagePath) {
    return { ok: false, reason: `No package path for ${arch}` };
  }

  const libraryPath = join(pkg.root, subPackagePath, libraryName(deps.env.platform));
  if (!(await deps.fs.exists(libraryPath))) {
    return { ok: false, reason: `Library missing: ${libraryPath}` };
  }

  try {
    const key = await libraryKey(deps, libraryPath);
    let inspection = key ? await getCachedInspection(deps, key) : undefined;
    if (!inspection) {
      const bytes = await deps.fs.readFile(libraryPath);
      const actualArch = detectArch(bytes);
      const sig =
        actualArch === arch
          ? await verifySignature(deps, libraryPath)
          : ({ ok: false, signature: 'invalid', reason: 'architecture' } as const);
      inspection = { arch: actualArch, signature: sig };
      // Кэшируем только окончательные ответы, чтобы случайный сбой команды не запомнился надолго.
      if (key && (sig.ok || actualArch !== arch)) await storeInspection(deps, key, inspection);
    }
    if (inspection.arch !== arch) {
      return { ok: false, reason: `Library architecture mismatch: ${inspection.arch ?? 'unknown'}` };
    }
    if (!inspection.signature.ok) {
      return { ok: false, reason: 'signature' };
    }
    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unable to read library';
    return { ok: false, reason };
  }
}

export async function listPackageFiles(deps: Deps, root: string): Promise<string[]> {
  const files: string[] = [];

  async function visit(dir: string, relativePrefix: string): Promise<void> {
    let entries;
    try {
      entries = await deps.fs.readDir(dir);
    } catch {
      return;
    }

    for (const entry of entries) {
      const relative = relativePrefix ? `${relativePrefix}/${entry.name}` : entry.name;
      const absolute = join(dir, entry.name);
      if (entry.isDir) {
        await visit(absolute, relative);
      } else {
        files.push(relative);
      }
    }
  }

  await visit(root, '');
  return files.sort((a, b) => a.localeCompare(b));
}

export async function findDonorPackages(deps: Deps, browser: Browser): Promise<CdmPackage[]> {
  const packages: CdmPackage[] = [];

  if (browser.versionDir) {
    const bundledRoot = join(browser.versionDir, 'WidevineCdm');
    const bundled = await readCdmPackage(deps, bundledRoot, {
      kind: 'bundled',
      browserId: browser.id,
    });
    if (bundled) {
      const validation = await validateCdmPackage(deps, bundled, browser.arch);
      if (validation.ok) packages.push(bundled);
    }
  }

  if (browser.userDataDir) {
    const componentRoot = join(browser.userDataDir, 'WidevineCdm');
    if (await deps.fs.exists(componentRoot)) {
      let entries: DirEntry[];
      try {
        entries = await deps.fs.readDir(componentRoot);
      } catch {
        entries = [];
      }
      for (const entry of entries) {
        if (!entry.isDir || !isVersionDirName(entry.name)) continue;
        const packageRoot = join(componentRoot, entry.name);
        const component = await readCdmPackage(deps, packageRoot, {
          kind: 'component',
          browserId: browser.id,
        });
        if (component) {
          const validation = await validateCdmPackage(deps, component, browser.arch);
          if (validation.ok) packages.push(component);
        }
      }
    }
  }

  return packages;
}

export function sourcePriority(pkg: CdmPackage): number {
  if (pkg.source.kind === 'store') return 1;
  if (pkg.source.kind === 'gecko-gmp') return 2;
  const id = pkg.source.browserId;
  if (id === 'webview2') return 3;
  if (id === 'edge') return 4;
  if (id === 'brave' || id === 'vivaldi' || id === 'opera' || id === 'yandex') return 5;
  if (id === 'chrome-beta' || id === 'chrome-dev' || id === 'chrome-canary') return 6;
  if (id === 'chrome') return 7;
  return 4;
}

export function pickBest(
  pkgs: CdmPackage[],
  arch: Arch,
  blockedVersions: readonly string[] = [],
): CdmPackage | null {
  const blocked = new Set(blockedVersions);
  const candidates = pkgs.filter(
    (pkg) => pkg.archPaths[arch] && parseVersion(pkg.version) && !blocked.has(pkg.version),
  );
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const verCmp = compareVersions(a.version, b.version);
    if (verCmp !== 0) return verCmp;
    return sourcePriority(a) - sourcePriority(b);
  });
  return candidates[candidates.length - 1];
}

export async function sha256(deps: Deps, path: string): Promise<string> {
  const bytes = await deps.fs.readFile(path);
  const digestInput = new Uint8Array(bytes.byteLength);
  digestInput.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', digestInput);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function normalizeCdmPath(path: string): string {
  return normalize(path, 'windows').replace(/\\/g, '/');
}
