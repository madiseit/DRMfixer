import type { Deps } from '../deps';
import type { Browser, Strategy } from '../model';
import { join } from '../paths';

export const WIDEVINE_COMPONENT_ID = 'oimompecagnajdejgnnjijobebaeigek';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function detectStrategy(deps: Deps, target: Browser): Promise<Strategy> {
  if (target.engine === 'gecko') {
    return 'gecko-gmp';
  }
  if (!target.userDataDir) {
    return 'component';
  }

  // Без версионной папки класть в «bundled» некуда: берём плоскую раскладку.
  const fallback: Strategy = target.versionDir ? 'bundled' : 'bundled-flat';
  // Папка WidevineCdm в профиле означает, что браузер ждёт модуль как обновляемый компонент.
  const hasComponentDir = await deps.fs.exists(join(target.userDataDir, 'WidevineCdm'));
  const noEntry: Strategy = hasComponentDir ? 'component' : fallback;

  const localStatePath = join(target.userDataDir, 'Local State');
  try {
    const raw = await deps.fs.readText(localStatePath);
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return noEntry;
    const ucd = parsed.updateclientdata;
    if (!isRecord(ucd)) return noEntry;
    const apps = ucd.apps;
    if (!isRecord(apps)) return noEntry;

    return Object.prototype.hasOwnProperty.call(apps, WIDEVINE_COMPONENT_ID)
      ? 'component'
      : noEntry;
  } catch {
    return 'component';
  }
}
