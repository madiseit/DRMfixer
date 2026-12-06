import type { Deps } from '../deps';
import type { Browser } from '../model';
import { basename, expandPath, join, normalize } from '../paths';
import { loadBrowserCatalog } from '../catalog';
import { findLatestVersionDir, hashPath, readExecutableArch } from './inspect';

async function firstExistingDir(deps: Deps, candidates: string[]): Promise<string | undefined> {
  for (const raw of candidates) {
    const expanded = expandPath(raw, deps.env);
    if (await deps.fs.exists(expanded)) return expanded;
  }
  return undefined;
}

/**
 * macOS: приложение .app, Widevine внутри фреймворка:
 * <App>/Contents/Frameworks/<Name> Framework.framework/Versions/<ver>/Libraries/WidevineCdm
 * Поэтому versionDir указывает на .../Versions/<ver>/Libraries, а bundled-копия ищется в <versionDir>/WidevineCdm.
 */
async function inspectMacApp(
  deps: Deps,
  appPath: string,
  frameworkName: string,
  exeName: string,
): Promise<{ exePath: string; versionDir?: string; version?: string } | null> {
  const exePath = join(appPath, 'Contents', 'MacOS', exeName);
  if (!(await deps.fs.exists(exePath))) return null;

  const versionsDir = join(
    appPath,
    'Contents',
    'Frameworks',
    `${frameworkName}.framework`,
    'Versions',
  );
  const match = await findLatestVersionDir(deps, versionsDir);
  if (!match) return { exePath };
  return {
    exePath,
    version: match.version,
    versionDir: join(match.versionDir, 'Libraries'),
  };
}

export async function discoverMac(deps: Deps): Promise<Browser[]> {
  const browsers: Browser[] = [];
  const seen = new Set<string>();

  for (const item of loadBrowserCatalog()) {
    const spec = item.macos;
    if (!spec) continue;

    for (const rawApp of spec.apps) {
      const appPath = expandPath(rawApp, deps.env);
      if (!(await deps.fs.exists(appPath))) continue;
      if (seen.has(appPath)) break;

      const found = await inspectMacApp(deps, appPath, spec.framework, spec.exe);
      if (!found) continue;

      const arch = (await readExecutableArch(deps, found.exePath)) ?? deps.env.arch;
      const userDataDir = await firstExistingDir(deps, spec.userDataDirs);

      seen.add(appPath);
      browsers.push({
        id: item.id,
        name: item.name,
        engine: item.engine,
        exePath: found.exePath,
        installDir: appPath,
        versionDir: found.versionDir,
        version: found.version,
        userDataDir,
        arch,
        processNames: [spec.exe],
      });
      break;
    }
  }

  // Неизвестные браузеры на Chromium: ищем в /Applications и ~/Applications.
  for (const root of ['/Applications', '~/Applications']) {
    const rootPath = expandPath(root, deps.env);
    let entries;
    try {
      entries = await deps.fs.readDir(rootPath);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDir || !entry.name.endsWith('.app')) continue;
      const appPath = join(rootPath, entry.name);
      if (seen.has(appPath)) continue;

      const appName = entry.name.slice(0, -4);
      if (await deps.fs.exists(join(appPath, 'Contents', 'Resources', 'app.asar'))) continue;

      const frameworksDir = join(appPath, 'Contents', 'Frameworks');
      let frameworks;
      try {
        frameworks = await deps.fs.readDir(frameworksDir);
      } catch {
        continue;
      }
      const fw = frameworks.find(
        (f) =>
          f.isDir &&
          f.name.endsWith(' Framework.framework') &&
          !/^(Electron|Chromium Embedded|Squirrel|Mantle|ReactiveObjC)/i.test(f.name),
      );
      if (!fw) continue;

      const frameworkName = fw.name.replace(/\.framework$/, '');
      const found = await inspectMacApp(deps, appPath, frameworkName, appName);
      if (!found || !found.versionDir) continue;

      // Браузером считаем только приложение с профилем Chromium рядом (Local State).
      const guessedUserData = join(deps.env.homeDir, 'Library', 'Application Support', appName);
      if (!(await deps.fs.exists(join(guessedUserData, 'Local State')))) continue;

      const arch = (await readExecutableArch(deps, found.exePath)) ?? deps.env.arch;
      seen.add(appPath);
      browsers.push({
        id: `custom:${hashPath(appPath)}`,
        name: appName,
        engine: 'chromium',
        exePath: found.exePath,
        installDir: appPath,
        versionDir: found.versionDir,
        version: found.version,
        userDataDir: guessedUserData,
        arch,
        processNames: [appName],
      });
    }
  }

  return browsers;
}

/**
 * Linux: Widevine рядом с браузером без папок версий:
 * <installDir>/WidevineCdm (манифест + _platform_specific/linux_x64/libwidevinecdm.so).
 * Поэтому versionDir = installDir, bundled-копия ищется в <installDir>/WidevineCdm.
 * Архитектуру берём у системы: файл chrome на Linux слишком большой, чтобы читать его целиком.
 */
export async function discoverLinux(deps: Deps): Promise<Browser[]> {
  const browsers: Browser[] = [];
  const seen = new Set<string>();

  for (const item of loadBrowserCatalog()) {
    const spec = item.linux;
    if (!spec) continue;

    for (const rawDir of spec.installDirs) {
      const installDir = expandPath(rawDir, deps.env);
      if (!(await deps.fs.exists(installDir))) continue;

      const exePath = normalize(join(installDir, spec.exe), 'linux');
      if (!(await deps.fs.exists(exePath))) continue;
      if (seen.has(exePath)) break;

      const userDataDir = await firstExistingDir(deps, spec.userDataDirs);

      seen.add(exePath);
      browsers.push({
        id: item.id,
        name: item.name,
        engine: item.engine,
        exePath,
        installDir,
        versionDir: installDir,
        userDataDir,
        arch: deps.env.arch,
        processNames: [basename(exePath)],
      });
      break;
    }
  }

  return browsers;
}
