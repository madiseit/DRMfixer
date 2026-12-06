import type { Deps } from '../deps';
import type { Browser, CdmPackage, Strategy } from '../model';
import { join, normalize } from '../paths';
import { isVersionDirName } from '../version';
import { installBundled } from './bundled';
import { isOwnedByStore, wrapElevationError } from './common';
import { installComponent, LINUX_HINT_FILENAME } from './component';
import { installFlat } from './flat';
import { installGecko, uninstallGecko } from './gecko';

export { NeedsElevationError, copyPackageAtomic, isOwnedByStore } from './common';
export { installComponent, LINUX_HINT_FILENAME } from './component';
export { installBundled } from './bundled';
export { installFlat } from './flat';
export { detectStrategy, WIDEVINE_COMPONENT_ID } from './detect';

export async function install(
  deps: Deps,
  target: Browser,
  pkg: CdmPackage,
  strategy: Strategy,
): Promise<{ destDir: string }> {
  switch (strategy) {
    case 'component':
      return installComponent(deps, target, pkg);
    case 'bundled':
      return installBundled(deps, target, pkg);
    case 'bundled-flat':
      return installFlat(deps, target, pkg);
    case 'gecko-gmp':
      return installGecko(deps, target, pkg);
  }
}

export async function uninstall(
  deps: Deps,
  target: Browser,
  strategy: Strategy,
): Promise<void> {
  try {
    if (strategy === 'gecko-gmp') {
      await uninstallGecko(deps, target);
      return;
    }
    if (strategy === 'component') {
      if (!target.userDataDir) return;
      const widevineRoot = join(target.userDataDir, 'WidevineCdm');
      if (!(await deps.fs.exists(widevineRoot))) return;

      const removedDirs = new Set<string>();
      const entries = await deps.fs.readDir(widevineRoot);
      for (const entry of entries) {
        if (!entry.isDir || !isVersionDirName(entry.name)) continue;
        const dir = join(widevineRoot, entry.name);
        if (await isOwnedByStore(deps, dir, target.arch)) {
          await deps.fs.remove(dir);
          removedDirs.add(normalize(dir, deps.env.platform));
        }
      }

      if (deps.env.platform === 'linux' && removedDirs.size > 0) {
        const hintPath = join(widevineRoot, LINUX_HINT_FILENAME);
        if (await deps.fs.exists(hintPath)) {
          try {
            const parsed = JSON.parse(await deps.fs.readText(hintPath)) as { Path?: unknown };
            if (
              typeof parsed.Path === 'string' &&
              removedDirs.has(normalize(parsed.Path, 'linux'))
            ) {
              await deps.fs.remove(hintPath);
            }
          } catch {
            // ignore corrupt hint file
          }
        }
      }
      return;
    }

    if (strategy === 'bundled') {
      if (!target.versionDir) return;
      const destDir = join(target.versionDir, 'WidevineCdm');
      if (await isOwnedByStore(deps, destDir, target.arch)) {
        await deps.fs.remove(destDir);
      }
      return;
    }

    if (strategy === 'bundled-flat') {
      const destDir = join(target.installDir, 'WidevineCdm');
      if (await isOwnedByStore(deps, destDir, target.arch)) {
        await deps.fs.remove(destDir);
      }
    }
  } catch (error) {
    throw wrapElevationError(error, `Failed to uninstall CDM for ${target.name}`);
  }
}
