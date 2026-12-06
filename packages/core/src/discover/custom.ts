import type { Deps } from '../deps';
import type { Browser } from '../model';
import { basename, dirname, expandPath, join, normalize } from '../paths';
import { isVersionDirName } from '../version';
import { findLatestVersionDir, hashPath, readExecutableArch } from './inspect';

export async function addCustom(deps: Deps, exePath: string): Promise<Browser> {
  const platform = deps.env.platform;
  const normExe = normalize(expandPath(exePath, deps.env), platform);

  if (!(await deps.fs.exists(normExe))) {
    throw new Error(`Executable not found: ${normExe}`);
  }

  let installDir = dirname(normExe, platform);
  let versionMatch = await findLatestVersionDir(deps, installDir);

  // If the user selected an exe directly inside ...\Application\<ver>\chrome.exe,
  // treat the parent directory as installDir so versionDir/userDataDir align cleanly.
  if (!versionMatch && isVersionDirName(basename(installDir))) {
    const verName = basename(installDir);
    const parentInstallDir = dirname(installDir, platform);
    versionMatch = { version: verName, versionDir: installDir };
    installDir = parentInstallDir;
  }

  const arch = (await readExecutableArch(deps, normExe)) ?? deps.env.arch;
  const guessedUserData = join(installDir, '..', 'User Data');
  const userDataDir = (await deps.fs.exists(guessedUserData)) ? guessedUserData : undefined;

  const exeName = basename(normExe);
  const parentName =
    basename(installDir).toLowerCase() === 'application'
      ? basename(dirname(installDir, platform))
      : basename(normExe, '.exe');

  return {
    id: `custom:${hashPath(normExe)}`,
    name: parentName || basename(normExe, '.exe'),
    engine: 'chromium',
    exePath: normExe,
    installDir,
    versionDir: versionMatch?.versionDir,
    version: versionMatch?.version,
    userDataDir,
    arch,
    processNames: [exeName],
  };
}
