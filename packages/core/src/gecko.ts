import type { Deps, DirEntry } from './deps';
import type { Arch } from './model';
import { join } from './paths';

/** Браузеры на движке Gecko, которым DRMfixer умеет добавлять защищённое видео. */
export interface GeckoTargetSpec {
  id: string;
  name: string;
  profilesRoot: string;
  exeCandidates: string[];
  processNames: string[];
}

export const GECKO_TARGET_SPECS: GeckoTargetSpec[] = [
  {
    id: 'zen',
    name: 'Zen',
    profilesRoot: '%APPDATA%\\zen\\Profiles',
    exeCandidates: [
      '%PROGRAMFILES%\\Zen Browser\\zen.exe',
      '%LOCALAPPDATA%\\Programs\\Zen Browser\\zen.exe',
      '%PROGRAMFILES(X86)%\\Zen Browser\\zen.exe',
    ],
    processNames: ['zen.exe'],
  },
  {
    id: 'waterfox',
    name: 'Waterfox',
    profilesRoot: '%APPDATA%\\Waterfox\\Profiles',
    exeCandidates: [
      '%PROGRAMFILES%\\Waterfox\\waterfox.exe',
      '%LOCALAPPDATA%\\Waterfox\\waterfox.exe',
    ],
    processNames: ['waterfox.exe'],
  },
  {
    id: 'floorp',
    name: 'Floorp',
    profilesRoot: '%APPDATA%\\Floorp\\Profiles',
    exeCandidates: ['%PROGRAMFILES%\\Floorp\\floorp.exe', '%LOCALAPPDATA%\\Floorp\\floorp.exe'],
    processNames: ['floorp.exe'],
  },
  {
    id: 'librewolf',
    name: 'LibreWolf',
    profilesRoot: '%APPDATA%\\librewolf\\Profiles',
    exeCandidates: [
      '%PROGRAMFILES%\\LibreWolf\\librewolf.exe',
      '%LOCALAPPDATA%\\LibreWolf\\librewolf.exe',
    ],
    processNames: ['librewolf.exe'],
  },
];

export const GECKO_GMP_DIR = 'gmp-widevinecdm';
const MARK_START = '// >>> DRMfixer (managed block, do not edit)';
const MARK_END = '// <<< DRMfixer';

/** Профили, которыми реально пользуются: у них есть prefs.js. */
export async function listGeckoProfiles(deps: Deps, profilesRoot: string): Promise<string[]> {
  if (!(await deps.fs.exists(profilesRoot))) return [];
  let entries: DirEntry[];
  try {
    entries = await deps.fs.readDir(profilesRoot);
  } catch {
    return [];
  }
  const profiles: string[] = [];
  for (const entry of entries) {
    if (!entry.isDir) continue;
    const dir = join(profilesRoot, entry.name);
    if (await deps.fs.exists(join(dir, 'prefs.js'))) profiles.push(dir);
  }
  return profiles;
}

export async function hasDrmfixerMarker(deps: Deps, profileDir: string): Promise<boolean> {
  const p = join(profileDir, 'user.js');
  if (!(await deps.fs.exists(p))) return false;
  try {
    return (await deps.fs.readText(p)).includes(MARK_START);
  } catch {
    return false;
  }
}

/** Версия, которую раньше записал DRMfixer (null, если блока нет). */
export async function readMarkedVersion(deps: Deps, profileDir: string): Promise<string | null> {
  const p = join(profileDir, 'user.js');
  if (!(await deps.fs.exists(p))) return null;
  try {
    const text = await deps.fs.readText(p);
    const start = text.indexOf(MARK_START);
    if (start < 0) return null;
    const m = /media\.gmp-widevinecdm\.version", "([^"]+)"/.exec(text.slice(start));
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export function geckoAbi(platform: Deps['env']['platform'], arch: Arch): string {
  if (platform === 'windows') {
    if (arch === 'arm64') return 'aarch64-msvc-aarch64';
    if (arch === 'x86') return 'x86-msvc-x86';
    return 'x86_64-msvc-x64';
  }
  return arch === 'arm64' ? 'aarch64-gcc3' : 'x86_64-gcc3';
}

function stripBlock(text: string): string {
  const start = text.indexOf(MARK_START);
  if (start < 0) return text;
  const endIdx = text.indexOf(MARK_END, start);
  const end = endIdx < 0 ? text.length : endIdx + MARK_END.length;
  return `${text.slice(0, start)}${text.slice(end)}`.replace(/\n{3,}/g, '\n\n');
}

/** Записывает наш блок настроек в user.js, остальное содержимое файла не трогает. */
export async function writeUserJsBlock(
  deps: Deps,
  profileDir: string,
  version: string,
  arch: Arch,
): Promise<void> {
  const p = join(profileDir, 'user.js');
  const existing = (await deps.fs.exists(p)) ? await deps.fs.readText(p) : '';
  const block = [
    MARK_START,
    `user_pref("media.gmp-widevinecdm.version", ${JSON.stringify(version)});`,
    `user_pref("media.gmp-widevinecdm.abi", ${JSON.stringify(geckoAbi(deps.env.platform, arch))});`,
    'user_pref("media.gmp-widevinecdm.enabled", true);',
    'user_pref("media.gmp-widevinecdm.visible", true);',
    'user_pref("media.gmp-provider.enabled", true);',
    'user_pref("media.eme.enabled", true);',
    MARK_END,
  ].join('\n');
  const base = stripBlock(existing).trimEnd();
  await deps.fs.writeFile(p, `${base ? `${base}\n\n` : ''}${block}\n`);
}

export async function removeUserJsBlock(deps: Deps, profileDir: string): Promise<void> {
  const p = join(profileDir, 'user.js');
  if (!(await deps.fs.exists(p))) return;
  const text = await deps.fs.readText(p);
  if (!text.includes(MARK_START)) return;
  const rest = stripBlock(text).trim();
  if (rest) await deps.fs.writeFile(p, `${rest}\n`);
  else await deps.fs.remove(p);
}
