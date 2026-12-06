import { dirname, normalize } from '@drmfix/core';
import type { Deps, DirEntry, ExecResult } from '@drmfix/core';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function keyOf(p: string): string {
  return normalize(p, 'windows').toLowerCase();
}

function originalPath(p: string): string {
  return normalize(p, 'windows');
}

export function createMockDeps(): Deps {
  const files = new Map<string, { path: string; data: Uint8Array }>();
  const dirs = new Set<string>();

  const ensureDir = (dirPath: string): void => {
    let cur = originalPath(dirPath);
    while (cur && !dirs.has(keyOf(cur))) {
      dirs.add(keyOf(cur));
      const parent = dirname(cur, 'windows');
      if (parent === cur || parent === '.') break;
      cur = parent;
    }
  };

  const setFile = (p: string, content: string | Uint8Array): void => {
    const norm = originalPath(p);
    ensureDir(dirname(norm, 'windows'));
    const data = typeof content === 'string' ? encoder.encode(content) : new Uint8Array(content);
    files.set(keyOf(norm), { path: norm, data });
  };

  const homeDir = 'C:\\Users\\Dev';
  const localAppData = `${homeDir}\\AppData\\Local`;
  const appData = `${homeDir}\\AppData\\Roaming`;
  const appDataDir = `${localAppData}\\DRMfixer`;

  const envMap: Record<string, string> = {
    USERPROFILE: homeDir,
    LOCALAPPDATA: localAppData,
    APPDATA: appData,
    PROGRAMFILES: 'C:\\Program Files',
    'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
  };

  // Fake donor: Google Chrome 158.0.8127.91 with WidevineCdm 4.10.3112.0
  const chromeVerDir = 'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91';
  setFile(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    new Uint8Array([0x4d, 0x5a]),
  );
  setFile(`${chromeVerDir}\\chrome.dll`, new Uint8Array([0x4d, 0x5a]));
  setFile(
    `${chromeVerDir}\\WidevineCdm\\manifest.json`,
    JSON.stringify(
      {
        manifest_version: 2,
        name: 'WidevineCdm',
        version: '4.10.3112.0',
        platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64/' }],
      },
      null,
      2,
    ),
  );
  setFile(
    `${chromeVerDir}\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll`,
    new Uint8Array([0x4d, 0x5a, 0x90, 0x00]),
  );
  setFile(
    `${chromeVerDir}\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll.sig`,
    new Uint8Array([0x01, 0x02, 0x03, 0x04]),
  );

  // Fake target: Helium 0.22.6.1 without WidevineCdm
  const heliumApp = `${localAppData}\\imput\\Helium\\Application`;
  const heliumVerDir = `${heliumApp}\\0.22.6.1`;
  const heliumUserData = `${localAppData}\\imput\\Helium\\User Data`;
  setFile(`${heliumApp}\\chrome.exe`, new Uint8Array([0x4d, 0x5a]));
  setFile(`${heliumVerDir}\\chrome.dll`, new Uint8Array([0x4d, 0x5a]));
  ensureDir(`${heliumUserData}\\WidevineCdm`);
  setFile(
    `${heliumUserData}\\Local State`,
    JSON.stringify({
      updateclientdata: {
        apps: {
          oimompecagnajdejgnnjijobebaeigek: {
            cohort: '1:0:',
          },
        },
      },
    }),
  );

  return {
    fs: {
      async readFile(p: string): Promise<Uint8Array> {
        const entry = files.get(keyOf(p));
        if (!entry) throw new Error(`ENOENT: ${p}`);
        return new Uint8Array(entry.data);
      },
      async readText(p: string): Promise<string> {
        const entry = files.get(keyOf(p));
        if (!entry) throw new Error(`ENOENT: ${p}`);
        return decoder.decode(entry.data);
      },
      async writeFile(p: string, data: Uint8Array | string): Promise<void> {
        setFile(p, data);
      },
      async exists(p: string): Promise<boolean> {
        const k = keyOf(p);
        return files.has(k) || dirs.has(k);
      },
      async readDir(p: string): Promise<DirEntry[]> {
        const dirKey = keyOf(p);
        if (!dirs.has(dirKey)) throw new Error(`ENOENT: ${p}`);
        const prefix = `${dirKey}\\`;
        const seen = new Map<string, boolean>();

        for (const { path } of files.values()) {
          const normKey = keyOf(path);
          if (!normKey.startsWith(prefix)) continue;
          const rest = path.slice(prefix.length);
          const slashIdx = rest.indexOf('\\');
          if (slashIdx === -1) {
            seen.set(rest, false);
          } else {
            seen.set(rest.slice(0, slashIdx), true);
          }
        }

        for (const d of dirs) {
          if (!d.startsWith(prefix) || d === dirKey) continue;
          const rest = d.slice(prefix.length);
          const first = rest.split('\\')[0];
          if (first && !seen.has(first)) {
            seen.set(first, true);
          }
        }

        return Array.from(seen.entries()).map(([name, isDir]) => ({ name, isDir }));
      },
      async mkdir(p: string): Promise<void> {
        ensureDir(p);
      },
      async copyFile(src: string, dst: string): Promise<void> {
        const entry = files.get(keyOf(src));
        if (!entry) throw new Error(`ENOENT: ${src}`);
        setFile(dst, entry.data);
      },
      async rename(src: string, dst: string): Promise<void> {
        const srcKey = keyOf(src);
        const entry = files.get(srcKey);
        if (entry) {
          files.delete(srcKey);
          setFile(dst, entry.data);
          return;
        }
        if (dirs.has(srcKey)) {
          const srcPrefix = `${srcKey}\\`;
          const dstNorm = originalPath(dst);
          ensureDir(dstNorm);
          for (const [k, v] of Array.from(files.entries())) {
            if (k.startsWith(srcPrefix)) {
              const rel = v.path.slice(srcPrefix.length);
              files.delete(k);
              setFile(`${dstNorm}\\${rel}`, v.data);
            }
          }
          dirs.delete(srcKey);
          return;
        }
        throw new Error(`ENOENT: ${src}`);
      },
      async remove(p: string): Promise<void> {
        const k = keyOf(p);
        files.delete(k);
        dirs.delete(k);
        const prefix = `${k}\\`;
        for (const fk of Array.from(files.keys())) {
          if (fk.startsWith(prefix)) files.delete(fk);
        }
        for (const dk of Array.from(dirs)) {
          if (dk.startsWith(prefix)) dirs.delete(dk);
        }
      },
    },
    async exec(cmd: string, args: string[]): Promise<ExecResult> {
      if (cmd === 'tasklist') {
        return { code: 0, stdout: '', stderr: '' };
      }
      return { code: 1, stdout: '', stderr: `Mock exec not implemented: ${cmd} ${args.join(' ')}` };
    },
    env: {
      platform: 'windows',
      arch: 'x64',
      get(name: string): string | undefined {
        return envMap[name.toUpperCase()];
      },
      homeDir,
      appDataDir,
    },
    now: () => new Date(),
    log: {
      debug(m: string, o?: object) {
        console.debug(m, o ?? '');
      },
      info(m: string, o?: object) {
        console.info(m, o ?? '');
      },
      warn(m: string, o?: object) {
        console.warn(m, o ?? '');
      },
      error(m: string, o?: object) {
        console.error(m, o ?? '');
      },
    },
  };
}

export const mockDeps: Deps = createMockDeps();
