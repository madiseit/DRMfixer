import type { Deps, DirEntry } from './deps';
import { listPackageFiles, pickBest, readCdmPackage, sha256, validateCdmPackage } from './cdm';
import type { Arch, CdmPackage } from './model';
import { WidevineManifestSchema } from './model';
import { dirname, join } from './paths';
import { compareVersions, isVersionDirName } from './version';

const HASHES_FILE = 'hashes.json';

interface StoreHashes {
  files: Record<string, string>;
  importedAt: string;
  source: CdmPackage['source'];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeRelativePath(path: string): boolean {
  return (
    path.length > 0 &&
    !path.startsWith('/') &&
    !path.startsWith('\\') &&
    !/^[A-Za-z]:/.test(path) &&
    !path.split(/[\\/]/).includes('..')
  );
}

function parsePackageSource(value: unknown): CdmPackage['source'] | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'store') {
    return Object.keys(value).length === 1 ? { kind: 'store' } : null;
  }
  if (
    (value.kind === 'bundled' || value.kind === 'component' || value.kind === 'gecko-gmp') &&
    typeof value.browserId === 'string'
  ) {
    return { kind: value.kind, browserId: value.browserId };
  }
  return null;
}

function parseStoreHashes(value: unknown): StoreHashes | null {
  if (!isRecord(value) || !isRecord(value.files)) return null;
  if (typeof value.importedAt !== 'string' || !Number.isFinite(Date.parse(value.importedAt))) {
    return null;
  }

  const source = parsePackageSource(value.source);
  if (!source) return null;

  const files: Record<string, string> = {};
  for (const [path, hash] of Object.entries(value.files)) {
    if (!isSafeRelativePath(path) || typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
      return null;
    }
    files[path] = hash;
  }

  return {
    files,
    importedAt: value.importedAt,
    source,
  };
}

function storeRoot(deps: Deps): string {
  return join(deps.env.appDataDir, 'DRMfixer', 'cdm-store');
}

function packageRoot(deps: Deps, version: string, arch: Arch): string {
  return join(storeRoot(deps), version, arch);
}

async function readHashes(deps: Deps, root: string): Promise<StoreHashes | null> {
  const path = join(root, HASHES_FILE);
  if (!(await deps.fs.exists(path))) return null;
  try {
    return parseStoreHashes(JSON.parse(await deps.fs.readText(path)));
  } catch {
    return null;
  }
}

function equalHashMaps(left: Record<string, string>, right: Record<string, string>): boolean {
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key])
  );
}

function equalFileSets(left: string[], right: string[]): boolean {
  const leftKeys = [...left].sort();
  const rightKeys = [...right].sort();
  return (
    leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index])
  );
}

async function hashPackageFiles(
  deps: Deps,
  root: string,
  files: string[],
): Promise<Record<string, string>> {
  const hashes: Record<string, string> = {};
  for (const file of files) {
    hashes[file] = await sha256(deps, join(root, file));
  }
  return hashes;
}

function randomSuffix(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function cleanupTmp(deps: Deps): Promise<void> {
  const root = storeRoot(deps);
  if (!(await deps.fs.exists(root))) return;

  async function visit(dir: string): Promise<void> {
    const entries = await deps.fs.readDir(dir);
    for (const entry of entries) {
      if (entry.name.includes('.tmp-')) {
        await deps.fs.remove(join(dir, entry.name));
      } else if (entry.isDir) {
        await visit(join(dir, entry.name));
      }
    }
  }

  await visit(root);
}

async function resolveGeckoSubPackagePath(
  deps: Deps,
  root: string,
  arch: Arch,
): Promise<string> {
  const osKey =
    deps.env.platform === 'windows' ? 'win' : deps.env.platform === 'macos' ? 'mac' : 'linux';
  const fallback = `_platform_specific/${osKey}_${arch}`;
  try {
    const parsed = WidevineManifestSchema.safeParse(
      JSON.parse(await deps.fs.readText(join(root, 'manifest.json'))),
    );
    if (!parsed.success) return fallback;
    for (const p of parsed.data.platforms) {
      if (p.os !== osKey) continue;
      const norm = p.arch.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match =
        (arch === 'x64' && ['x64', 'amd64', 'x8664', 'win64', 'winx64', 'macx64', 'linuxx64'].includes(norm)) ||
        (arch === 'x86' && ['x86', 'i386', 'i686', 'ia32', 'win32', 'winx86', 'linuxx86'].includes(norm)) ||
        (arch === 'arm64' && ['arm64', 'aarch64', 'winarm64', 'macarm64', 'linuxarm64'].includes(norm));
      if (match) {
        return p.sub_package_path.replace(/^[/\\]+|[/\\]+$/g, '') || fallback;
      }
    }
  } catch {
    // fallback
  }
  return fallback;
}

export async function importPackage(deps: Deps, pkg: CdmPackage, arch: Arch): Promise<CdmPackage> {
  await cleanupTmp(deps);

  const sourceValidation = await validateCdmPackage(deps, pkg, arch);
  if (!sourceValidation.ok) {
    throw new Error(`Cannot import invalid package: ${sourceValidation.reason}`);
  }

  const files = (await listPackageFiles(deps, pkg.root)).filter((file) => file !== HASHES_FILE);
  if (files.length === 0) throw new Error(`Package has no files: ${pkg.root}`);

  const sourceHashes = await hashPackageFiles(deps, pkg.root, files);
  const geckoSubPath =
    pkg.source.kind === 'gecko-gmp'
      ? await resolveGeckoSubPackagePath(deps, pkg.root, arch)
      : null;

  const fileMapping: Array<{ srcRel: string; dstRel: string; hash: string }> = files.map((file) => {
    const isBinaryOrSig = /\.(dll|so|dylib|sig)$/i.test(file);
    const dstRel =
      geckoSubPath && isBinaryOrSig && !file.includes('/') ? `${geckoSubPath}/${file}` : file;
    return { srcRel: file, dstRel, hash: sourceHashes[file] };
  });

  const targetHashes: Record<string, string> = {};
  for (const item of fileMapping) {
    targetHashes[item.dstRel] = item.hash;
  }

  const dest = packageRoot(deps, pkg.version, arch);

  if (await deps.fs.exists(dest)) {
    const stored = await readCdmPackage(deps, dest, { kind: 'store' });
    const storedHashes = await readHashes(deps, dest);
    if (
      stored?.version === pkg.version &&
      storedHashes !== null &&
      equalHashMaps(storedHashes.files, targetHashes) &&
      (await verifyStored(deps, stored)) &&
      (await validateCdmPackage(deps, stored, arch)).ok
    ) {
      return stored;
    }
  }

  const tmp = `${dest}.tmp-${randomSuffix()}`;
  await deps.fs.mkdir(tmp);
  try {
    for (const item of fileMapping) {
      const sourcePath = join(pkg.root, item.srcRel);
      const targetPath = join(tmp, item.dstRel);
      await deps.fs.mkdir(dirname(targetPath, deps.env.platform));
      await deps.fs.copyFile(sourcePath, targetPath);

      const copiedHash = await sha256(deps, targetPath);
      const sourceHashAfterCopy = await sha256(deps, sourcePath);
      if (copiedHash !== item.hash || sourceHashAfterCopy !== item.hash) {
        throw new Error(`Package changed while importing: ${item.srcRel}`);
      }
    }

    const metadata: StoreHashes = {
      files: targetHashes,
      importedAt: deps.now().toISOString(),
      source: pkg.source,
    };
    await deps.fs.writeFile(join(tmp, HASHES_FILE), JSON.stringify(metadata, null, 2));

    const temporaryPackage = await readCdmPackage(deps, tmp, { kind: 'store' });
    if (!temporaryPackage || !(await validateCdmPackage(deps, temporaryPackage, arch)).ok) {
      throw new Error('Imported package failed validation');
    }

    await deps.fs.remove(dest);
    await deps.fs.rename(tmp, dest);

    const stored = await readCdmPackage(deps, dest, { kind: 'store' });
    if (
      !stored ||
      !(await validateCdmPackage(deps, stored, arch)).ok ||
      !(await verifyStored(deps, stored))
    ) {
      await deps.fs.remove(dest);
      throw new Error('Stored package failed validation');
    }
    return stored;
  } finally {
    await deps.fs.remove(tmp);
  }
}

export async function listStored(deps: Deps, arch: Arch): Promise<CdmPackage[]> {
  const root = storeRoot(deps);
  if (!(await deps.fs.exists(root))) return [];

  const versions = await deps.fs.readDir(root);
  const packages: CdmPackage[] = [];
  for (const versionEntry of versions) {
    if (!versionEntry.isDir || versionEntry.name.includes('.tmp-')) continue;
    if (!isVersionDirName(versionEntry.name)) continue;

    const packageDir = packageRoot(deps, versionEntry.name, arch);
    if (!(await deps.fs.exists(packageDir))) continue;

    const pkg = await readCdmPackage(deps, packageDir, { kind: 'store' });
    if (
      !pkg ||
      pkg.version !== versionEntry.name ||
      !(await validateCdmPackage(deps, pkg, arch)).ok
    ) {
      continue;
    }
    if (await verifyStored(deps, pkg)) packages.push(pkg);
  }

  packages.sort((a, b) => compareVersions(a.version, b.version));
  return packages;
}

export async function bestStored(deps: Deps, arch: Arch): Promise<CdmPackage | null> {
  return pickBest(await listStored(deps, arch), arch);
}

export async function verifyStored(deps: Deps, pkg: CdmPackage): Promise<boolean> {
  try {
    const metadata = await readHashes(deps, pkg.root);
    if (!metadata) return false;

    const actualFiles = (await listPackageFiles(deps, pkg.root)).filter(
      (file) => file !== HASHES_FILE,
    );
    if (!equalFileSets(Object.keys(metadata.files), actualFiles)) return false;

    for (const [relativePath, expectedHash] of Object.entries(metadata.files)) {
      if ((await sha256(deps, join(pkg.root, relativePath))) !== expectedHash) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function prune(deps: Deps, arch: Arch, keep = 3): Promise<void> {
  if (!Number.isInteger(keep) || keep < 0) {
    throw new RangeError('keep must be a non-negative integer');
  }

  const root = storeRoot(deps);
  if (!(await deps.fs.exists(root))) return;

  const entries = await deps.fs.readDir(root);
  const versions: DirEntry[] = [];
  for (const entry of entries) {
    if (
      !entry.isDir ||
      entry.name.includes('.tmp-') ||
      !isVersionDirName(entry.name) ||
      !(await deps.fs.exists(packageRoot(deps, entry.name, arch)))
    ) {
      continue;
    }
    versions.push(entry);
  }
  versions.sort((a, b) => compareVersions(b.name, a.name));

  for (const entry of versions.slice(keep)) {
    const archDir = packageRoot(deps, entry.name, arch);
    if (!(await deps.fs.exists(archDir))) continue;
    await deps.fs.remove(archDir);

    const versionDir = join(root, entry.name);
    const remaining = await deps.fs.readDir(versionDir);
    if (remaining.length === 0) await deps.fs.remove(versionDir);
  }
}
