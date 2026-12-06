import type { Deps } from './deps';
import type { Arch } from './model';
import { join } from './paths';
import type { SignatureCheck } from './signature';

/**
 * Кэш результата проверки библиотеки Widevine (архитектура и подпись) по пути, размеру и времени изменения.
 * Без него каждая загрузка списка читала бы десятки мегабайт ради тех же самых проверок.
 */
export interface LibraryInspection {
  arch: Arch | null;
  signature: SignatureCheck;
}

const memory = new WeakMap<Deps, Map<string, LibraryInspection>>();

function cachePath(deps: Deps): string {
  return join(deps.env.appDataDir, 'DRMfixer', 'library-cache.json');
}

function memoryFor(deps: Deps): Map<string, LibraryInspection> {
  let m = memory.get(deps);
  if (!m) {
    m = new Map();
    memory.set(deps, m);
  }
  return m;
}

export async function libraryKey(deps: Deps, filePath: string): Promise<string | null> {
  if (!deps.fs.stat) return null;
  const info = await deps.fs.stat(filePath);
  if (!info) return null;
  return `${filePath}|${info.size}|${Math.round(info.mtimeMs)}`;
}

async function readDisk(deps: Deps): Promise<Record<string, LibraryInspection>> {
  const p = cachePath(deps);
  if (!(await deps.fs.exists(p))) return {};
  try {
    const parsed: unknown = JSON.parse(await deps.fs.readText(p));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, LibraryInspection>;
    }
  } catch {
    // повреждённый кэш просто игнорируем
  }
  return {};
}

export async function getCachedInspection(
  deps: Deps,
  key: string,
): Promise<LibraryInspection | undefined> {
  const mem = memoryFor(deps);
  const hit = mem.get(key);
  if (hit) return hit;
  const disk = await readDisk(deps);
  if (disk[key]) {
    mem.set(key, disk[key]);
    return disk[key];
  }
  return undefined;
}

export async function storeInspection(
  deps: Deps,
  key: string,
  value: LibraryInspection,
): Promise<void> {
  memoryFor(deps).set(key, value);
  // Храним только свежие записи: старые версии файлов в кэше не нужны.
  const disk = await readDisk(deps);
  const filePrefix = key.slice(0, key.indexOf('|') + 1);
  for (const k of Object.keys(disk)) {
    if (k.startsWith(filePrefix)) delete disk[k];
  }
  disk[key] = value;
  try {
    await deps.fs.mkdir(join(deps.env.appDataDir, 'DRMfixer'));
    await deps.fs.writeFile(cachePath(deps), JSON.stringify(disk));
  } catch {
    // кэш необязателен
  }
}
