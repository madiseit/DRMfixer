import {
  findDonorPackages,
  listPackageFiles,
  pickBest,
  readCdmPackage,
  sha256,
  validateCdmPackage,
} from './cdm';
import { loadConfig } from './config';
import type { Deps } from './deps';
import { GECKO_GMP_DIR, listGeckoProfiles, readMarkedVersion } from './gecko';
import { discoverGeckoSources } from './discover/gecko';
import { discover } from './discover/index';
import type { Binding, Browser, CdmPackage, Health } from './model';
import { join } from './paths';
import { listStored } from './store';
import { compareVersions, isVersionDirName } from './version';

const HASHES_FILE = 'hashes.json';

export interface HealthContext {
  browsers?: Browser[];
  bestAvailable?: CdmPackage | null;
  blockedVersions?: readonly string[];
}

async function hashDirFiles(
  deps: Deps,
  root: string,
): Promise<Record<string, string> | null> {
  if (!(await deps.fs.exists(root))) return null;
  const files = (await listPackageFiles(deps, root)).filter((f) => f !== HASHES_FILE);
  if (files.length === 0) return null;
  const hashes: Record<string, string> = {};
  for (const file of files) {
    hashes[file] = await sha256(deps, join(root, file));
  }
  return hashes;
}

function equalHashMaps(a: Record<string, string>, b: Record<string, string>): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  return (
    keysA.length === keysB.length &&
    keysA.every((key, idx) => key === keysB[idx] && a[key] === b[key])
  );
}

async function verifyAgainstStoreIfPresent(
  deps: Deps,
  installedDir: string,
  version: string,
  arch: Browser['arch'],
): Promise<boolean> {
  const storedList = await listStored(deps, arch);
  const matchingVersionStored = storedList.filter((s) => s.version === version);
  if (matchingVersionStored.length === 0) {
    return true;
  }

  const installedHashes = await hashDirFiles(deps, installedDir);
  if (!installedHashes) return false;

  for (const stored of matchingVersionStored) {
    const storedHashes = await hashDirFiles(deps, stored.root);
    if (storedHashes && equalHashMaps(installedHashes, storedHashes)) {
      return true;
    }
  }
  return false;
}

export async function inspectInstalledDir(
  deps: Deps,
  dir: string,
  target: Browser,
  kind: 'component' | 'gecko-gmp' = 'component',
): Promise<{ ok: true; pkg: CdmPackage } | { ok: false; health: Health }> {
  if (!(await deps.fs.exists(dir))) {
    return { ok: false, health: { kind: 'missing' } };
  }

  const pkg = await readCdmPackage(deps, dir, { kind, browserId: target.id });
  if (!pkg) {
    return { ok: false, health: { kind: 'corrupt', reason: 'Invalid or missing manifest.json' } };
  }

  const validation = await validateCdmPackage(deps, pkg, target.arch);
  if (!validation.ok) {
    return { ok: false, health: { kind: 'corrupt', reason: validation.reason } };
  }

  // У Gecko плоская раскладка файлов, по хэшам с хранилищем её не сверить.
  const hashOk =
    kind === 'gecko-gmp' ||
    (await verifyAgainstStoreIfPresent(deps, dir, pkg.version, target.arch));
  if (!hashOk) {
    return {
      ok: false,
      health: { kind: 'corrupt', reason: 'File hash mismatch with store' },
    };
  }

  return { ok: true, pkg };
}

export async function findInstalledPackage(
  deps: Deps,
  target: Browser,
  strategy: Binding['strategy'],
): Promise<{ ok: true; pkg: CdmPackage; dir: string } | { ok: false; health: Health }> {
  if (strategy === 'gecko-gmp') {
    const profiles = target.userDataDir ? await listGeckoProfiles(deps, target.userDataDir) : [];
    let first: { ok: true; pkg: CdmPackage; dir: string } | null = null;
    let versionFloor: string | null = null;
    for (const profile of profiles) {
      const version = await readMarkedVersion(deps, profile);
      if (!version) return { ok: false, health: { kind: 'missing' } };
      const dir = join(profile, GECKO_GMP_DIR, version);
      const inspected = await inspectInstalledDir(deps, dir, target, 'gecko-gmp');
      if (!inspected.ok) return inspected;
      if (!first || compareVersions(inspected.pkg.version, versionFloor ?? '0') < 0) {
        first = { ok: true, pkg: inspected.pkg, dir };
        versionFloor = inspected.pkg.version;
      }
    }
    return first ?? { ok: false, health: { kind: 'missing' } };
  }

  if (strategy === 'component') {
    if (!target.userDataDir) {
      return { ok: false, health: { kind: 'missing' } };
    }
    const widevineRoot = join(target.userDataDir, 'WidevineCdm');
    if (!(await deps.fs.exists(widevineRoot))) {
      return { ok: false, health: { kind: 'missing' } };
    }

    const entries = await deps.fs.readDir(widevineRoot);
    const versionDirs = entries
      .filter((e) => e.isDir && !e.name.includes('.tmp-') && isVersionDirName(e.name))
      .map((e) => e.name)
      .sort((a, b) => compareVersions(b, a));

    if (versionDirs.length === 0) {
      return { ok: false, health: { kind: 'missing' } };
    }

    const newestDir = join(widevineRoot, versionDirs[0]);
    const inspected = await inspectInstalledDir(deps, newestDir, target);
    return inspected.ok ? { ok: true, pkg: inspected.pkg, dir: newestDir } : inspected;
  }

  if (strategy === 'bundled') {
    if (!target.versionDir) {
      return { ok: false, health: { kind: 'missing' } };
    }
    const dir = join(target.versionDir, 'WidevineCdm');
    const inspected = await inspectInstalledDir(deps, dir, target);
    return inspected.ok ? { ok: true, pkg: inspected.pkg, dir } : inspected;
  }

  if (strategy === 'bundled-flat') {
    const dir = join(target.installDir, 'WidevineCdm');
    const inspected = await inspectInstalledDir(deps, dir, target);
    return inspected.ok ? { ok: true, pkg: inspected.pkg, dir } : inspected;
  }

  return { ok: false, health: { kind: 'missing' } };
}

export async function collectBestCandidate(
  deps: Deps,
  browsers: Browser[],
  binding: Binding,
  target: Browser,
  blockedVersions?: readonly string[],
): Promise<CdmPackage | null> {
  const blocked = blockedVersions ?? (await loadConfig(deps)).blockedCdmVersions ?? [];
  const candidates: CdmPackage[] = [];

  if (binding.donorId) {
    const donor = browsers.find((b) => b.id === binding.donorId);
    if (donor) {
      candidates.push(...(await findDonorPackages(deps, donor)));
    } else {
      const geckoSources = await discoverGeckoSources(deps, blocked);
      const geckoDonor = geckoSources.find((g) => g.browser.id === binding.donorId);
      if (geckoDonor) candidates.push(geckoDonor.cdm);
    }
  } else {
    for (const browser of browsers) {
      if (browser.id === target.id) continue;
      candidates.push(...(await findDonorPackages(deps, browser)));
    }
    const geckoSources = await discoverGeckoSources(deps, blocked);
    for (const g of geckoSources) {
      candidates.push(g.cdm);
    }
  }

  candidates.push(...(await listStored(deps, target.arch)));
  return pickBest(candidates, target.arch, blocked);
}

export async function health(
  deps: Deps,
  binding: Binding,
  ctx: HealthContext = {},
): Promise<Health> {
  const browsers = ctx.browsers ?? (await discover(deps));
  const target = browsers.find((b) => b.id === binding.targetId);
  if (!target) {
    return { kind: 'target-gone' };
  }

  const installed = await findInstalledPackage(deps, target, binding.strategy);
  if (!installed.ok) {
    return installed.health;
  }

  const blocked = ctx.blockedVersions ?? (await loadConfig(deps)).blockedCdmVersions ?? [];
  const bestAvailable =
    ctx.bestAvailable !== undefined
      ? ctx.bestAvailable
      : await collectBestCandidate(deps, browsers, binding, target, blocked);

  if (blocked.includes(installed.pkg.version)) {
    if (bestAvailable) {
      return {
        kind: 'outdated',
        have: installed.pkg.version,
        available: bestAvailable.version,
      };
    }
    return { kind: 'corrupt', reason: 'blocked' };
  }

  if (bestAvailable && compareVersions(installed.pkg.version, bestAvailable.version) < 0) {
    return {
      kind: 'outdated',
      have: installed.pkg.version,
      available: bestAvailable.version,
    };
  }

  return { kind: 'ok', cdmVersion: installed.pkg.version };
}
