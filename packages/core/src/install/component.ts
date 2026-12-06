import type { Deps } from '../deps';
import type { Browser, CdmPackage } from '../model';
import { join } from '../paths';
import { compareVersions, isVersionDirName } from '../version';
import { copyPackageAtomic, isOwnedByStore, wrapElevationError } from './common';

export const LINUX_HINT_FILENAME = 'latest-component-updated-widevine-cdm';

export async function installComponent(
  deps: Deps,
  target: Browser,
  pkg: CdmPackage,
): Promise<{ destDir: string }> {
  if (!target.userDataDir) {
    throw new Error(`Target browser "${target.name}" has no userDataDir for component strategy`);
  }

  const widevineRoot = join(target.userDataDir, 'WidevineCdm');
  const destDir = join(widevineRoot, pkg.version);

  await copyPackageAtomic(deps, pkg, target.arch, destDir);

  // Prune old versions among OURS: keep current + 1 previous (2 total)
  try {
    const entries = await deps.fs.readDir(widevineRoot);
    const ownedVersions: string[] = [];

    for (const entry of entries) {
      if (!entry.isDir || entry.name.includes('.tmp-') || !isVersionDirName(entry.name)) {
        continue;
      }
      if (entry.name === pkg.version) {
        ownedVersions.push(entry.name);
        continue;
      }
      const dir = join(widevineRoot, entry.name);
      if (await isOwnedByStore(deps, dir, target.arch)) {
        ownedVersions.push(entry.name);
      }
    }

    ownedVersions.sort((a, b) => compareVersions(b, a));
    for (const oldVer of ownedVersions.slice(2)) {
      if (oldVer === pkg.version) continue;
      await deps.fs.remove(join(widevineRoot, oldVer));
    }
  } catch (error) {
    throw wrapElevationError(error, `Failed to prune old component versions in ${widevineRoot}`);
  }

  if (deps.env.platform === 'linux') {
    const hintPath = join(widevineRoot, LINUX_HINT_FILENAME);
    try {
      await deps.fs.writeFile(hintPath, JSON.stringify({ Path: destDir }));
    } catch (error) {
      throw wrapElevationError(error, `Failed to write Linux hint file ${hintPath}`);
    }
  }

  return { destDir };
}
