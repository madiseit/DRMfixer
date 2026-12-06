import { Volume } from 'memfs';
import type { Arch, Deps, DirEntry, ExecResult } from '../../src';
import { dirname, normalize } from '../../src/paths';

export interface MemDepsOptions {
  files?: Record<string, string | Uint8Array>;
  platform?: 'windows' | 'macos' | 'linux';
  arch?: Arch;
  env?: Record<string, string>;
  homeDir?: string;
  appDataDir?: string;
  now?: Date | (() => Date);
  exec?: (cmd: string, args: string[]) => Promise<ExecResult> | ExecResult;
  signatures?: Record<string, 'google' | 'unsigned' | 'other'>;
}

function toVirtualPath(p: string, platform: 'windows' | 'macos' | 'linux'): string {
  const norm = normalize(p, platform).replace(/\\/g, '/');
  const driveMatch = /^([A-Za-z]):\/(.*)$/.exec(norm);
  if (driveMatch) {
    const [, drive, rest] = driveMatch;
    return rest ? `/__drive_${drive.toLowerCase()}/${rest}` : `/__drive_${drive.toLowerCase()}`;
  }
  const uncMatch = /^\/\/([^/]+)\/([^/]+)(?:\/(.*))?$/.exec(norm);
  if (uncMatch) {
    const [, host, share, rest] = uncMatch;
    return rest ? `/__unc_${host}/${share}/${rest}` : `/__unc_${host}/${share}`;
  }
  if (norm.startsWith('/')) {
    return norm;
  }
  return norm === '.' ? '/__rel' : `/__rel/${norm}`;
}

export function createMemDeps(opts: MemDepsOptions = {}): Deps {
  const platform = opts.platform ?? 'windows';
  const arch = opts.arch ?? 'x64';
  const vol = new Volume();

  const defaultHomeDir =
    opts.homeDir ??
    (platform === 'windows'
      ? 'C:\\Users\\TestUser'
      : platform === 'macos'
        ? '/Users/testuser'
        : '/home/testuser');

  const defaultAppDataDir =
    opts.appDataDir ??
    (platform === 'windows'
      ? `${defaultHomeDir}\\AppData\\Local\\DRMfixer`
      : platform === 'macos'
        ? `${defaultHomeDir}/Library/Application Support/DRMfixer`
        : `${defaultHomeDir}/.local/share/drmfixer`);

  const defaultEnv: Record<string, string> =
    platform === 'windows'
      ? {
          USERPROFILE: defaultHomeDir,
          LOCALAPPDATA: `${defaultHomeDir}\\AppData\\Local`,
          APPDATA: `${defaultHomeDir}\\AppData\\Roaming`,
          PROGRAMFILES: 'C:\\Program Files',
          'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
        }
      : {
          HOME: defaultHomeDir,
        };

  const envMap = new Map<string, string>();
  for (const [k, v] of Object.entries({ ...defaultEnv, ...opts.env })) {
    envMap.set(platform === 'windows' ? k.toUpperCase() : k, v);
  }

  if (opts.files) {
    for (const [rawPath, content] of Object.entries(opts.files)) {
      const vp = toVirtualPath(rawPath, platform);
      const parent = toVirtualPath(dirname(rawPath, platform), platform);
      vol.mkdirSync(parent, { recursive: true });
      vol.writeFileSync(vp, content);
    }
  }

  const fixedNow =
    typeof opts.now === 'function' ? undefined : (opts.now ?? new Date('2026-12-05T12:00:00.000Z'));
  const nowFn: () => Date = typeof opts.now === 'function' ? opts.now : () => fixedNow as Date;

  return {
    fs: {
      async readFile(p: string): Promise<Uint8Array> {
        const data = await vol.promises.readFile(toVirtualPath(p, platform));
        if (typeof data === 'string') {
          return new TextEncoder().encode(data);
        }
        return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      },
      async readText(p: string): Promise<string> {
        const data = await vol.promises.readFile(toVirtualPath(p, platform), 'utf8');
        return String(data);
      },
      async writeFile(p: string, data: Uint8Array | string): Promise<void> {
        await vol.promises.writeFile(toVirtualPath(p, platform), data);
      },
      async exists(p: string): Promise<boolean> {
        try {
          await vol.promises.access(toVirtualPath(p, platform));
          return true;
        } catch {
          return false;
        }
      },
      async stat(p: string): Promise<{ size: number; mtimeMs: number } | null> {
        try {
          const s = await vol.promises.stat(toVirtualPath(p, platform));
          return { size: Number(s.size), mtimeMs: Number(s.mtimeMs) };
        } catch {
          return null;
        }
      },
      async readDir(p: string): Promise<DirEntry[]> {
        const entries = await vol.promises.readdir(toVirtualPath(p, platform), {
          withFileTypes: true,
        });
        return entries.map((entry) => ({
          name: String(entry.name),
          isDir: entry.isDirectory(),
        }));
      },
      async mkdir(p: string): Promise<void> {
        await vol.promises.mkdir(toVirtualPath(p, platform), { recursive: true });
      },
      async copyFile(src: string, dst: string): Promise<void> {
        await vol.promises.copyFile(toVirtualPath(src, platform), toVirtualPath(dst, platform));
      },
      async rename(src: string, dst: string): Promise<void> {
        await vol.promises.rename(toVirtualPath(src, platform), toVirtualPath(dst, platform));
      },
      async remove(p: string): Promise<void> {
        await vol.promises.rm(toVirtualPath(p, platform), { recursive: true, force: true });
      },
    },
    async exec(cmd: string, args: string[]): Promise<ExecResult> {
      if (opts.exec) {
        return opts.exec(cmd, args);
      }
      if (cmd === 'powershell' && args.join(' ').includes('Get-AuthenticodeSignature')) {
        const joined = args.join(' ');
        const match = /-LiteralPath '([^']+)'/.exec(joined);
        const litPath = match ? match[1].replace(/''/g, "'") : '';
        const mode = opts.signatures
          ? Object.entries(opts.signatures).find(([k]) =>
              litPath.toLowerCase().includes(k.toLowerCase()),
            )?.[1]
          : 'google';
        if (mode === 'unsigned') {
          return { code: 0, stdout: JSON.stringify({ Status: 1, Subject: null }), stderr: '' };
        }
        if (mode === 'other') {
          return {
            code: 0,
            stdout: JSON.stringify({ Status: 0, Subject: 'CN=Evil Corp, O=Evil Corp' }),
            stderr: '',
          };
        }
        return {
          code: 0,
          stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
          stderr: '',
        };
      }
      return { code: 1, stdout: '', stderr: `Command not mocked: ${cmd}` };
    },
    env: {
      platform,
      arch,
      get(name: string): string | undefined {
        return envMap.get(platform === 'windows' ? name.toUpperCase() : name);
      },
      homeDir: defaultHomeDir,
      appDataDir: defaultAppDataDir,
    },
    now: nowFn,
    log: {
      debug() {},
      info() {},
      warn() {},
      error() {},
    },
  };
}
