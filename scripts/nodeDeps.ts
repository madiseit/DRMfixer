import { execFile } from 'node:child_process';
import * as fsp from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import process from 'node:process';
import type { Arch, Deps, DirEntry, ExecResult } from '../packages/core/src/index';

function mapPlatform(): Deps['env']['platform'] {
  switch (process.platform) {
    case 'win32':
      return 'windows';
    case 'darwin':
      return 'macos';
    default:
      return 'linux';
  }
}

function mapArch(): Arch {
  switch (process.arch) {
    case 'arm64':
      return 'arm64';
    case 'ia32':
      return 'x86';
    default:
      return 'x64';
  }
}

export function createNodeDeps(): Deps {
  const platform = mapPlatform();
  const homeDir = os.homedir();
  const appDataDir =
    platform === 'windows'
      ? path.join(process.env.LOCALAPPDATA ?? path.join(homeDir, 'AppData', 'Local'), 'DRMfixer')
      : platform === 'macos'
        ? path.join(homeDir, 'Library', 'Application Support', 'DRMfixer')
        : path.join(homeDir, '.local', 'share', 'drmfixer');

  return {
    fs: {
      async readFile(p: string): Promise<Uint8Array> {
        const buf = await fsp.readFile(p);
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      },
      async readText(p: string): Promise<string> {
        return fsp.readFile(p, 'utf8');
      },
      async writeFile(p: string, data: Uint8Array | string): Promise<void> {
        await fsp.writeFile(p, data);
      },
      async exists(p: string): Promise<boolean> {
        try {
          await fsp.access(p);
          return true;
        } catch {
          return false;
        }
      },
      async stat(p: string): Promise<{ size: number; mtimeMs: number } | null> {
        try {
          const s = await fsp.stat(p);
          return { size: s.size, mtimeMs: s.mtimeMs };
        } catch {
          return null;
        }
      },
      async readDir(p: string): Promise<DirEntry[]> {
        const entries = await fsp.readdir(p, { withFileTypes: true });
        return entries.map((e) => ({ name: e.name, isDir: e.isDirectory() }));
      },
      async mkdir(p: string): Promise<void> {
        await fsp.mkdir(p, { recursive: true });
      },
      async copyFile(src: string, dst: string): Promise<void> {
        await fsp.copyFile(src, dst);
      },
      async rename(src: string, dst: string): Promise<void> {
        await fsp.rename(src, dst);
      },
      async remove(p: string): Promise<void> {
        await fsp.rm(p, { recursive: true, force: true });
      },
    },
    exec(cmd: string, args: string[]): Promise<ExecResult> {
      return new Promise((resolve) => {
        execFile(
          cmd,
          args,
          { windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
          (err, stdout, stderr) => {
            const exitCode =
              err && typeof (err as NodeJS.ErrnoException & { code?: unknown }).code === 'number'
                ? ((err as unknown as { code: number }).code ?? 1)
                : err
                  ? 1
                  : 0;
            resolve({
              code: exitCode,
              stdout: String(stdout ?? ''),
              stderr: String(stderr ?? ''),
            });
          },
        );
      });
    },
    env: {
      platform,
      arch: mapArch(),
      get(name: string): string | undefined {
        if (platform === 'windows') {
          const upper = name.toUpperCase();
          for (const [k, v] of Object.entries(process.env)) {
            if (k.toUpperCase() === upper) return v;
          }
          return undefined;
        }
        return process.env[name];
      },
      homeDir,
      appDataDir,
    },
    now: () => new Date(),
    log: {
      debug() {},
      info() {},
      warn() {},
      error() {},
    },
  };
}
