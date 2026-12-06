import type { Deps } from '../deps';
import type { Browser, CdmPackage } from '../model';
import { join } from '../paths';
import { copyPackageAtomic } from './common';

export async function installBundled(
  deps: Deps,
  target: Browser,
  pkg: CdmPackage,
): Promise<{ destDir: string }> {
  if (!target.versionDir) {
    throw new Error(`Target browser "${target.name}" has no versionDir for bundled strategy`);
  }

  const destDir = join(target.versionDir, 'WidevineCdm');
  await copyPackageAtomic(deps, pkg, target.arch, destDir);
  return { destDir };
}
