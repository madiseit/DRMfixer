import type { Deps } from '../deps';
import type { Browser, CdmPackage } from '../model';
import { join } from '../paths';
import { copyPackageAtomic } from './common';

export async function installFlat(
  deps: Deps,
  target: Browser,
  pkg: CdmPackage,
): Promise<{ destDir: string }> {
  const destDir = join(target.installDir, 'WidevineCdm');
  await copyPackageAtomic(deps, pkg, target.arch, destDir);
  return { destDir };
}
