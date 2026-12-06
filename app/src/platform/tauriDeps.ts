import type { Arch, Deps, DirEntry, ExecResult } from '@drmfix/core';
import { normalize } from '@drmfix/core';
import { dataDir, homeDir, localDataDir } from '@tauri-apps/api/path';
import {
  copyFile,
  exists,
  mkdir,
  readDir,
  readFile,
  readTextFile,
  remove,
  rename,
  stat,
  writeFile,
  writeTextFile,
} from '@tauri-apps/plugin-fs';
import { debug, error, info, warn } from '@tauri-apps/plugin-log';
import { arch as osArch, platform as osPlatform } from '@tauri-apps/plugin-os';
import { Command } from '@tauri-apps/plugin-shell';

function mapPlatform(raw: string): Deps['env']['platform'] {
  if (raw === 'windows') return 'windows';
  if (raw === 'macos' || raw === 'darwin') return 'macos';
  return 'linux';
}

function mapArch(raw: string): Arch {
  if (raw === 'aarch64' || raw === 'arm64') return 'arm64';
  if (raw === 'x86' || raw === 'i686' || raw === 'i386') return 'x86';
  return 'x64';
}

function stripTrailingSep(p: string, plat: Deps['env']['platform']): string {
  const norm = normalize(p, plat);
  if (plat === 'windows') {
    return norm.length > 3 ? norm.replace(/\\+$/, '') : norm;
  }
  return norm.length > 1 ? norm.replace(/\/+$/, '') : norm;
}

export async function createTauriDeps(): Promise<Deps> {
  const plat = mapPlatform(osPlatform());
  const resolvedArch = mapArch(osArch());

  const [rawLocalData, rawRoamingData, rawHome] = await Promise.all([
    localDataDir(),
    dataDir(),
    homeDir(),
  ]);

  const appDataDir = stripTrailingSep(rawLocalData, plat);
  const roamingDir = stripTrailingSep(rawRoamingData, plat);
  const userHome = stripTrailingSep(rawHome, plat);

  const envMap = new Map<string, string>();
  if (plat === 'windows') {
    envMap.set('LOCALAPPDATA', appDataDir);
    envMap.set('APPDATA', roamingDir);
    envMap.set('USERPROFILE', userHome);
    envMap.set('PROGRAMFILES', 'C:\\Program Files');
    envMap.set('PROGRAMFILES(X86)', 'C:\\Program Files (x86)');
  } else {
    envMap.set('HOME', userHome);
    envMap.set('XDG_DATA_HOME', appDataDir);
  }

  return {
    fs: {
      async readFile(p: string): Promise<Uint8Array> {
        return readFile(p);
      },
      async readText(p: string): Promise<string> {
        return readTextFile(p);
      },
      async writeFile(p: string, data: Uint8Array | string): Promise<void> {
        if (typeof data === 'string') {
          await writeTextFile(p, data);
        } else {
          await writeFile(p, data);
        }
      },
      async exists(p: string): Promise<boolean> {
        return exists(p);
      },
      async stat(p: string): Promise<{ size: number; mtimeMs: number } | null> {
        try {
          const info = await stat(p);
          return { size: info.size, mtimeMs: info.mtime ? info.mtime.getTime() : 0 };
        } catch {
          return null;
        }
      },
      async readDir(p: string): Promise<DirEntry[]> {
        const entries = await readDir(p);
        return entries.map((entry) => ({
          name: entry.name,
          isDir: entry.isDirectory,
        }));
      },
      async mkdir(p: string): Promise<void> {
        await mkdir(p, { recursive: true });
      },
      async copyFile(src: string, dst: string): Promise<void> {
        await copyFile(src, dst);
      },
      async rename(src: string, dst: string): Promise<void> {
        await rename(src, dst);
      },
      async remove(p: string): Promise<void> {
        // Сообщения ОС локализованы (на русской Windows «Не удается найти файл»),
        // поэтому отсутствие файла проверяем заранее, а не по тексту ошибки.
        if (!(await exists(p))) return;
        try {
          await remove(p, { recursive: true });
        } catch (err) {
          const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
          if (
            msg.includes('not found') ||
            msg.includes('enoent') ||
            msg.includes('cannot find') ||
            msg.includes('os error 2') ||
            msg.includes('os error 3')
          ) {
            return;
          }
          throw err;
        }
      },
    },
    async exec(cmd: string, args: string[]): Promise<ExecResult> {
      try {
        const output = await Command.create(cmd, args).execute();
        return {
          code: output.code ?? 1,
          stdout: output.stdout,
          stderr: output.stderr,
        };
      } catch (err) {
        return {
          code: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : String(err),
        };
      }
    },
    env: {
      platform: plat,
      arch: resolvedArch,
      get(name: string): string | undefined {
        return envMap.get(plat === 'windows' ? name.toUpperCase() : name);
      },
      homeDir: userHome,
      appDataDir,
    },
    now: () => new Date(),
    log: {
      debug(m: string, o?: object) {
        void debug(o ? `${m} ${JSON.stringify(o)}` : m);
      },
      info(m: string, o?: object) {
        void info(o ? `${m} ${JSON.stringify(o)}` : m);
      },
      warn(m: string, o?: object) {
        void warn(o ? `${m} ${JSON.stringify(o)}` : m);
      },
      error(m: string, o?: object) {
        void error(o ? `${m} ${JSON.stringify(o)}` : m);
      },
    },
  };
}
