import { readCdmPackage, sha256, validateCdmPackage } from '../cdm';
import type { Deps } from '../deps';
import {
  GECKO_GMP_DIR,
  hasDrmfixerMarker,
  listGeckoProfiles,
  readMarkedVersion,
  removeUserJsBlock,
  writeUserJsBlock,
} from '../gecko';
import type { Browser, CdmPackage } from '../model';
import { dirname, join } from '../paths';
import { isVersionDirName } from '../version';
import { randomSuffix, wrapElevationError } from './common';

const BINARY = /\.(dll|so|dylib|sig)$/i;

async function listFilesFlat(deps: Deps, dir: string): Promise<string[]> {
  const entries = await deps.fs.readDir(dir);
  return entries.filter((e) => !e.isDir).map((e) => e.name);
}

/**
 * Gecko ждёт плоскую папку `gmp-widevinecdm/<версия>` с manifest.json и библиотекой.
 * Берём файлы из пакета хранилища и раскладываем их плоско.
 */
async function copyFlat(deps: Deps, pkg: CdmPackage, target: Browser, destDir: string) {
  const sub = pkg.archPaths[target.arch] ?? '.';
  const libDir = sub === '.' ? pkg.root : join(pkg.root, sub);
  const rootFiles = (await listFilesFlat(deps, pkg.root)).filter(
    (f) => f === 'manifest.json' || /^license/i.test(f),
  );
  const libFiles = (await listFilesFlat(deps, libDir)).filter((f) => BINARY.test(f));
  if (!libFiles.some((f) => /widevinecdm\.(dll|dylib)$|libwidevinecdm\.so$/i.test(f))) {
    throw new Error(`Widevine library not found in ${libDir}`);
  }

  const tmpDir = `${destDir}.tmp-${randomSuffix()}`;
  try {
    await deps.fs.mkdir(dirname(destDir, deps.env.platform));
    await deps.fs.mkdir(tmpDir);
    const copies: Array<[string, string]> = [
      ...rootFiles.map((f): [string, string] => [join(pkg.root, f), join(tmpDir, f)]),
      ...libFiles.map((f): [string, string] => [join(libDir, f), join(tmpDir, f)]),
    ];
    for (const [src, dst] of copies) {
      await deps.fs.copyFile(src, dst);
      if ((await sha256(deps, src)) !== (await sha256(deps, dst))) {
        throw new Error(`Checksum mismatch after copy: ${dst}`);
      }
    }
    const check = await readCdmPackage(deps, tmpDir, { kind: 'gecko-gmp', browserId: target.id });
    if (!check || !(await validateCdmPackage(deps, check, target.arch)).ok) {
      throw new Error('Copied DRM files failed validation');
    }
    await deps.fs.remove(destDir);
    await deps.fs.rename(tmpDir, destDir);
  } finally {
    try {
      await deps.fs.remove(tmpDir);
    } catch {
      // сохраняем исходную ошибку
    }
  }
}

export async function geckoProfiles(deps: Deps, target: Browser): Promise<string[]> {
  return target.userDataDir ? listGeckoProfiles(deps, target.userDataDir) : [];
}

export async function installGecko(
  deps: Deps,
  target: Browser,
  pkg: CdmPackage,
): Promise<{ destDir: string }> {
  const profiles = await geckoProfiles(deps, target);
  if (profiles.length === 0) {
    throw new Error(`No ${target.name} profiles found`);
  }
  let last = '';
  try {
    for (const profile of profiles) {
      const destDir = join(profile, GECKO_GMP_DIR, pkg.version);
      const previous = await readMarkedVersion(deps, profile);
      await copyFlat(deps, pkg, target, destDir);
      await writeUserJsBlock(deps, profile, pkg.version, target.arch);
      // Убираем только свою прежнюю версию, чужие папки браузера не трогаем.
      if (previous && previous !== pkg.version && isVersionDirName(previous)) {
        await deps.fs.remove(join(profile, GECKO_GMP_DIR, previous));
      }
      last = destDir;
    }
  } catch (error) {
    throw wrapElevationError(error, `Failed to install DRM files for ${target.name}`);
  }
  return { destDir: last };
}

export async function uninstallGecko(deps: Deps, target: Browser): Promise<void> {
  for (const profile of await geckoProfiles(deps, target)) {
    if (!(await hasDrmfixerMarker(deps, profile))) continue;
    const version = await readMarkedVersion(deps, profile);
    if (version && isVersionDirName(version)) {
      await deps.fs.remove(join(profile, GECKO_GMP_DIR, version));
    }
    await removeUserJsBlock(deps, profile);
  }
}
