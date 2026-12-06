import { pickBest, readCdmPackage, validateCdmPackage } from '../cdm';
import type { Deps, DirEntry } from '../deps';
import type { Browser, CdmPackage } from '../model';
import {
  GECKO_TARGET_SPECS,
  hasDrmfixerMarker,
  listGeckoProfiles,
  type GeckoTargetSpec,
} from '../gecko';
import { dirname, expandPath, join } from '../paths';
import { isVersionDirName } from '../version';

interface GeckoSpec {
  id: string;
  name: string;
  profilesRoot: string;
}

const WINDOWS_GECKO_SPECS: GeckoSpec[] = [
  { id: 'firefox', name: 'Firefox', profilesRoot: '%APPDATA%\\Mozilla\\Firefox\\Profiles' },
  { id: 'zen', name: 'Zen', profilesRoot: '%APPDATA%\\zen\\Profiles' },
  { id: 'librewolf', name: 'LibreWolf', profilesRoot: '%APPDATA%\\librewolf\\Profiles' },
  { id: 'waterfox', name: 'Waterfox', profilesRoot: '%APPDATA%\\Waterfox\\Profiles' },
  { id: 'floorp', name: 'Floorp', profilesRoot: '%APPDATA%\\Floorp\\Profiles' },
];

const FIREFOX_EXE_CANDIDATES: Record<string, string[]> = {
  firefox: [
    '%PROGRAMFILES%\\Mozilla Firefox\\firefox.exe',
    '%PROGRAMFILES(X86)%\\Mozilla Firefox\\firefox.exe',
    '%LOCALAPPDATA%\\Mozilla Firefox\\firefox.exe',
  ],
};

async function geckoExePath(
  deps: Deps,
  spec: Pick<GeckoTargetSpec, 'exeCandidates'>,
): Promise<string> {
  for (const candidate of spec.exeCandidates) {
    const expanded = expandPath(candidate, deps.env);
    if (/%[^%]+%/.test(expanded)) continue;
    if (await deps.fs.exists(expanded)) return expanded;
  }
  return '';
}

/** Установленные Gecko-браузеры, которым можно добавить защищённое видео (пока только Windows). */
export async function discoverGeckoTargets(deps: Deps): Promise<Browser[]> {
  if (deps.env.platform !== 'windows') return [];
  const found: Browser[] = [];
  for (const spec of GECKO_TARGET_SPECS) {
    const profilesRoot = expandPath(spec.profilesRoot, deps.env);
    if (/%[^%]+%/.test(profilesRoot)) continue;
    if ((await listGeckoProfiles(deps, profilesRoot)).length === 0) continue;

    const exePath = await geckoExePath(deps, spec);
    if (!exePath) continue;

    found.push({
      id: spec.id,
      name: spec.name,
      engine: 'gecko',
      exePath,
      installDir: dirname(exePath, deps.env.platform),
      userDataDir: profilesRoot,
      arch: deps.env.arch,
      processNames: spec.processNames,
    });
  }
  return found;
}

export interface GeckoDonorSource {
  browser: Browser;
  cdm: CdmPackage;
}

export async function discoverGeckoSources(
  deps: Deps,
  blockedVersions: readonly string[] = [],
): Promise<GeckoDonorSource[]> {
  if (deps.env.platform !== 'windows') return [];

  const results: GeckoDonorSource[] = [];
  const arch = deps.env.arch;

  for (const spec of WINDOWS_GECKO_SPECS) {
    const profilesRoot = expandPath(spec.profilesRoot, deps.env);
    if (/%[^%]+%/.test(profilesRoot)) continue;
    if (!(await deps.fs.exists(profilesRoot))) continue;
    // Профиль остаётся на диске и после удаления браузера: без самого браузера он не источник.
    const exeCandidates =
      GECKO_TARGET_SPECS.find((t) => t.id === spec.id)?.exeCandidates ??
      FIREFOX_EXE_CANDIDATES[spec.id];
    if (exeCandidates && !(await geckoExePath(deps, { exeCandidates }))) continue;

    let profileEntries: DirEntry[];
    try {
      profileEntries = await deps.fs.readDir(profilesRoot);
    } catch {
      continue;
    }

    const validPkgs: CdmPackage[] = [];
    let bestProfileDir = profilesRoot;

    for (const profile of profileEntries) {
      if (!profile.isDir) continue;
      const profileDir = join(profilesRoot, profile.name);
      const gmpRoot = join(profileDir, 'gmp-widevinecdm');
      if (!(await deps.fs.exists(gmpRoot))) continue;
      // Копии, которые положил сам DRMfixer, источником не считаем.
      if (await hasDrmfixerMarker(deps, profileDir)) continue;

      let verEntries: DirEntry[];
      try {
        verEntries = await deps.fs.readDir(gmpRoot);
      } catch {
        continue;
      }

      for (const ver of verEntries) {
        if (!ver.isDir || !isVersionDirName(ver.name)) continue;
        const pkgDir = join(gmpRoot, ver.name);
        const pkg = await readCdmPackage(deps, pkgDir, {
          kind: 'gecko-gmp',
          browserId: spec.id,
        });
        if (!pkg) continue;
        const validation = await validateCdmPackage(deps, pkg, arch);
        if (validation.ok) {
          validPkgs.push(pkg);
          bestProfileDir = profileDir;
        }
      }
    }

    const best = pickBest(validPkgs, arch, blockedVersions);
    if (best) {
      results.push({
        browser: {
          id: spec.id,
          name: spec.name,
          engine: 'gecko',
          exePath: '',
          installDir: profilesRoot,
          userDataDir: bestProfileDir,
          arch,
          processNames: [],
        },
        cdm: best,
      });
    }
  }

  return results;
}
