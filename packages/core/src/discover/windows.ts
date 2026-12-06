import type { Deps } from '../deps';
import type { Browser } from '../model';
import { basename, dirname, expandPath, join, normalize } from '../paths';
import { loadBrowserCatalog } from '../catalog';
import {
  findLatestVersionDir,
  hashPath,
  isChromiumVersionDir,
  looksLikeChromium,
  readExecutableArch,
} from './inspect';

interface RegistryEntry {
  name?: string;
  exePath: string;
}

const REG_KEYS = [
  'HKLM\\SOFTWARE\\Clients\\StartMenuInternet',
  'HKCU\\SOFTWARE\\Clients\\StartMenuInternet',
] as const;

const UNEXPANDED_VAR_RE = /%[^%]+%/;

function extractExePathFromCommand(commandValue: string): string | null {
  const trimmed = commandValue.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('"')) {
    const closeIdx = trimmed.indexOf('"', 1);
    if (closeIdx > 1) {
      return trimmed.slice(1, closeIdx);
    }
    return null;
  }

  const exeMatch = /^(.*?\.exe)(?:\s|$)/i.exec(trimmed);
  if (exeMatch) {
    return exeMatch[1];
  }

  const spaceIdx = trimmed.indexOf(' ');
  return spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
}

export function parseStartMenuInternetRegistry(output: string): RegistryEntry[] {
  const byClientKey = new Map<string, { name?: string; exePath?: string }>();
  let currentKeyPath = '';

  const lines = output.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line) continue;

    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      currentKeyPath = line.trim();
      continue;
    }

    // Имя значения по умолчанию локализуется («(Default)», «(По умолчанию)») и может содержать пробелы.
    const match = /^\s+(\(.*?\)|\S+)\s+REG_\w+\s+(.+)$/.exec(line);
    if (!match || !currentKeyPath) continue;

    const [, valueName, valueData] = match;
    const upperKey = currentKeyPath.toUpperCase();
    const marker = '\\STARTMENUINTERNET\\';
    const markerIdx = upperKey.indexOf(marker);
    if (markerIdx === -1) continue;

    const afterMarker = currentKeyPath.slice(markerIdx + marker.length);
    const slashIdx = afterMarker.indexOf('\\');
    const clientId = slashIdx === -1 ? afterMarker : afterMarker.slice(0, slashIdx);
    if (!clientId) continue;

    const rootPrefix = currentKeyPath
      .slice(0, markerIdx + marker.length + clientId.length)
      .toUpperCase();
    let entry = byClientKey.get(rootPrefix);
    if (!entry) {
      entry = {};
      byClientKey.set(rootPrefix, entry);
    }

    const subPath = slashIdx === -1 ? '' : afterMarker.slice(slashIdx + 1).toLowerCase();
    const isDefaultValue = valueName.startsWith('(') && valueName.endsWith(')');
    if (subPath === '' && isDefaultValue) {
      entry.name = entry.name ?? valueData.trim();
    } else if (subPath === 'capabilities' && valueName.toLowerCase() === 'applicationname') {
      entry.name = valueData.trim();
    } else if (subPath === 'shell\\open\\command' && isDefaultValue) {
      const exe = extractExePathFromCommand(valueData);
      if (exe) {
        entry.exePath = exe;
      }
    }
  }

  const results: RegistryEntry[] = [];
  for (const entry of byClientKey.values()) {
    if (entry.exePath) {
      results.push({ name: entry.name, exePath: entry.exePath });
    }
  }
  return results;
}

/**
 * На Windows с не английским языком `reg` отвечает в OEM-кодировке (cp866 и т. п.),
 * а оболочка Tauri читает вывод только как UTF-8 и падает. Тогда просим PowerShell
 * прочитать реестр сам и отдать результат в UTF-8.
 */
async function queryRegistry(
  deps: Deps,
  regKey: string,
): Promise<{ code: number; stdout: string }> {
  const direct = await deps.exec('reg', ['query', regKey, '/s']);
  if (direct.code === 0 && direct.stdout) return direct;

  const script = [
    `$o = (reg query '${regKey}' /s | Out-String)`,
    '$b = [Text.Encoding]::UTF8.GetBytes($o)',
    '$s = [Console]::OpenStandardOutput()',
    '$s.Write($b, 0, $b.Length)',
    '$s.Flush()',
  ].join('; ');
  const viaPowerShell = await deps.exec('powershell', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    script,
  ]);
  return viaPowerShell.code === 0 ? viaPowerShell : direct;
}

async function resolveFirstExistingDir(
  deps: Deps,
  candidates: string[],
): Promise<string | undefined> {
  for (const raw of candidates) {
    const expanded = expandPath(raw, deps.env);
    if (UNEXPANDED_VAR_RE.test(expanded)) continue;
    if (await deps.fs.exists(expanded)) {
      return expanded;
    }
  }
  return undefined;
}

export async function discoverWindows(deps: Deps): Promise<Browser[]> {
  const catalog = loadBrowserCatalog();
  const browsers: Browser[] = [];
  const seenExePaths = new Set<string>();

  for (const rawItem of catalog) {
    const winSpec = rawItem.windows;
    if (!winSpec) continue;
    const item = { ...rawItem, windows: winSpec };
    for (const rawInstallDir of item.windows.installDirs) {
      const installDir = expandPath(rawInstallDir, deps.env);
      if (UNEXPANDED_VAR_RE.test(installDir)) continue;
      if (!(await deps.fs.exists(installDir))) continue;

      const versionMatch =
        item.versionDirLayout === 'flat' ? null : await findLatestVersionDir(deps, installDir);

      let exePath = join(installDir, item.windows.exe);
      if (!(await deps.fs.exists(exePath))) {
        if (versionMatch) {
          const inVer = join(versionMatch.versionDir, item.windows.exe);
          if (await deps.fs.exists(inVer)) {
            exePath = inVer;
          } else {
            continue;
          }
        } else {
          continue;
        }
      }

      const normExe = normalize(exePath, 'windows');
      const dedupeKey = normExe.toLowerCase();
      if (seenExePaths.has(dedupeKey)) {
        break;
      }

      const arch = (await readExecutableArch(deps, normExe)) ?? deps.env.arch;
      const userDataDir = await resolveFirstExistingDir(deps, item.windows.userDataDirs);

      seenExePaths.add(dedupeKey);
      browsers.push({
        id: item.id,
        name: item.name,
        engine: item.engine,
        exePath: normExe,
        installDir,
        versionDir: versionMatch?.versionDir,
        version: versionMatch?.version,
        userDataDir,
        arch,
        processNames: item.processNames,
      });
      break;
    }
  }

  for (const regKey of REG_KEYS) {
    const res = await queryRegistry(deps, regKey);
    if (res.code !== 0 || !res.stdout) continue;

    const regEntries = parseStartMenuInternetRegistry(res.stdout);
    for (const regEntry of regEntries) {
      const normExe = normalize(expandPath(regEntry.exePath, deps.env), 'windows');
      const dedupeKey = normExe.toLowerCase();
      if (seenExePaths.has(dedupeKey)) continue;
      if (!(await deps.fs.exists(normExe))) continue;

      const installDir = dirname(normExe, 'windows');
      const versionMatch = await findLatestVersionDir(deps, installDir);
      const checkDir = versionMatch?.versionDir ?? installDir;
      if (
        !(await isChromiumVersionDir(deps, checkDir)) &&
        !(await looksLikeChromium(deps, checkDir)) &&
        !(await looksLikeChromium(deps, installDir))
      ) {
        continue;
      }

      // Приложения на Electron не подхватывают модуль из папки: это не браузеры для нашей задачи.
      if (
        (await deps.fs.exists(join(installDir, 'LICENSE.electron.txt'))) ||
        (await deps.fs.exists(join(installDir, 'electron_wer.dll')))
      ) {
        continue;
      }

      const arch = (await readExecutableArch(deps, normExe)) ?? deps.env.arch;
      const localData = deps.env.get('LOCALAPPDATA');
      const names = [regEntry.name, basename(normExe, '.exe')].filter(
        (n): n is string => Boolean(n),
      );
      const userDataCandidates = [
        join(installDir, '..', 'User Data'),
        join(installDir, 'User Data'),
        ...(localData
          ? names.flatMap((n) => [join(localData, n, 'User Data'), join(localData, n, 'Chromium')])
          : []),
      ];
      // Папка профиля бывает названа нестандартно («Ardia WebUI\Chromium»): ищем по имени браузера.
      if (localData) {
        try {
          for (const entry of await deps.fs.readDir(localData)) {
            if (!entry.isDir) continue;
            const lower = entry.name.toLowerCase();
            if (names.some((n) => n.length >= 3 && lower.includes(n.toLowerCase()))) {
              userDataCandidates.push(
                join(localData, entry.name, 'User Data'),
                join(localData, entry.name, 'Chromium'),
              );
            }
          }
        } catch {
          // каталог недоступен: остаются прямые догадки
        }
      }
      let userDataDir: string | undefined;
      for (const candidate of userDataCandidates) {
        if (await deps.fs.exists(candidate)) {
          userDataDir = normalize(candidate, 'windows');
          break;
        }
      }
      const exeName = basename(normExe);

      seenExePaths.add(dedupeKey);
      browsers.push({
        id: `custom:${hashPath(normExe)}`,
        name: regEntry.name ?? basename(normExe, '.exe'),
        engine: 'chromium',
        exePath: normExe,
        installDir,
        versionDir: versionMatch?.versionDir,
        version: versionMatch?.version,
        userDataDir,
        arch,
        processNames: [exeName],
      });
    }
  }

  return browsers;
}
