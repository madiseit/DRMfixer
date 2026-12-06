import {
  listPackageFiles,
  readCdmPackage,
  sha256,
  validateCdmPackage,
} from '../cdm';
import type { Deps } from '../deps';
import type { Arch, CdmPackage } from '../model';
import { listStored } from '../store';
import { dirname, join } from '../paths';

const HASHES_FILE = 'hashes.json';

export class NeedsElevationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'NeedsElevationError';
  }
}

/** Браузер запущен и держит файлы защищённого видео: их нельзя убрать, пока он открыт. */
export class BrowserInUseError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'BrowserInUseError';
  }
}

export function isAccessDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'EACCES' || code === 'EPERM') return true;
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  return (
    lower.includes('eacces') ||
    lower.includes('eperm') ||
    lower.includes('access denied') ||
    lower.includes('access is denied') ||
    lower.includes('os error 5') ||
    lower.includes('permission denied')
  );
}

export function wrapElevationError(error: unknown, context: string): Error {
  if (error instanceof NeedsElevationError) return error;
  if (isAccessDeniedError(error)) {
    const detail = error instanceof Error ? error.message : String(error);
    return new NeedsElevationError(`${context}: ${detail}`, { cause: error });
  }
  return error instanceof Error ? error : new Error(String(error));
}

export function randomSuffix(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function copyPackageAtomic(
  deps: Deps,
  pkg: CdmPackage,
  arch: Arch,
  destDir: string,
): Promise<void> {
  const validation = await validateCdmPackage(deps, pkg, arch);
  if (!validation.ok) {
    throw new Error(`Cannot install invalid CDM package: ${validation.reason}`);
  }

  const files = (await listPackageFiles(deps, pkg.root)).filter((f) => f !== HASHES_FILE);
  if (files.length === 0) {
    throw new Error(`CDM package has no files: ${pkg.root}`);
  }

  const sourceHashes: Record<string, string> = {};
  for (const file of files) {
    sourceHashes[file] = await sha256(deps, join(pkg.root, file));
  }

  const tmpDir = `${destDir}.tmp-${randomSuffix()}`;

  try {
    await deps.fs.mkdir(dirname(destDir, deps.env.platform));
    await deps.fs.mkdir(tmpDir);

    for (const file of files) {
      const srcPath = join(pkg.root, file);
      const tmpPath = join(tmpDir, file);
      await deps.fs.mkdir(dirname(tmpPath, deps.env.platform));
      await deps.fs.copyFile(srcPath, tmpPath);

      const copiedHash = await sha256(deps, tmpPath);
      if (copiedHash !== sourceHashes[file]) {
        throw new Error(`Checksum mismatch after copy: ${file}`);
      }
    }

    const tmpPkg = await readCdmPackage(deps, tmpDir, pkg.source);
    if (!tmpPkg || !(await validateCdmPackage(deps, tmpPkg, arch)).ok) {
      throw new Error('Copied CDM package failed validation');
    }

    await deps.fs.remove(destDir);
    await deps.fs.rename(tmpDir, destDir);
  } catch (error) {
    throw wrapElevationError(error, `Failed to install CDM into ${destDir}`);
  } finally {
    try {
      await deps.fs.remove(tmpDir);
    } catch {
      // ignore cleanup error so original error is preserved
    }
  }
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

/**
 * Checks whether an installed CDM directory matches any package in cdm-store by SHA-256.
 * Used to distinguish our installed copies from browser-managed versions.
 */
export async function isOwnedByStore(
  deps: Deps,
  dir: string,
  arch: Arch,
): Promise<boolean> {
  const dirHashes = await hashDirFiles(deps, dir);
  if (!dirHashes) return false;

  const storedPackages = await listStored(deps, arch);
  for (const stored of storedPackages) {
    const storedHashes = await hashDirFiles(deps, stored.root);
    if (storedHashes && equalHashMaps(dirHashes, storedHashes)) {
      return true;
    }
  }
  return false;
}
