import { describe, expect, it, vi } from 'vitest';
import type { Deps, DirEntry, ExecResult } from '@drmfix/core';
import { config, dirname, enable, listTargets, normalize } from '@drmfix/core';
import type { UnwatchFn, WatchEvent } from '@tauri-apps/plugin-fs';
import { createBackgroundWatcher } from './watcher';

function createTestDeps(initialFiles: Record<string, string | Uint8Array>): Deps {
  const files = new Map<string, { path: string; data: Uint8Array }>();
  const dirs = new Set<string>();
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const keyOf = (p: string) => normalize(p, 'windows').toLowerCase();
  const ensureDir = (d: string) => {
    let cur = normalize(d, 'windows');
    while (cur && !dirs.has(keyOf(cur))) {
      dirs.add(keyOf(cur));
      const parent = dirname(cur, 'windows');
      if (parent === cur || parent === '.') break;
      cur = parent;
    }
  };
  const setFile = (p: string, content: string | Uint8Array) => {
    const norm = normalize(p, 'windows');
    ensureDir(dirname(norm, 'windows'));
    files.set(keyOf(norm), {
      path: norm,
      data: typeof content === 'string' ? enc.encode(content) : new Uint8Array(content),
    });
  };

  for (const [k, v] of Object.entries(initialFiles)) {
    setFile(k, v);
  }

  const homeDir = 'C:\\Users\\TestUser';
  const envMap: Record<string, string> = {
    USERPROFILE: homeDir,
    LOCALAPPDATA: `${homeDir}\\AppData\\Local`,
    APPDATA: `${homeDir}\\AppData\\Roaming`,
    PROGRAMFILES: 'C:\\Program Files',
    'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
  };

  return {
    fs: {
      async readFile(p: string) {
        const entry = files.get(keyOf(p));
        if (!entry) throw new Error(`ENOENT: ${p}`);
        return new Uint8Array(entry.data);
      },
      async readText(p: string) {
        const entry = files.get(keyOf(p));
        if (!entry) throw new Error(`ENOENT: ${p}`);
        return dec.decode(entry.data);
      },
      async writeFile(p: string, data: Uint8Array | string) {
        setFile(p, data);
      },
      async exists(p: string) {
        const k = keyOf(p);
        return files.has(k) || dirs.has(k);
      },
      async readDir(p: string): Promise<DirEntry[]> {
        const dk = keyOf(p);
        if (!dirs.has(dk)) throw new Error(`ENOENT: ${p}`);
        const prefix = `${dk}\\`;
        const seen = new Map<string, boolean>();
        for (const { path } of files.values()) {
          const nk = keyOf(path);
          if (!nk.startsWith(prefix)) continue;
          const rest = path.slice(prefix.length);
          const idx = rest.indexOf('\\');
          seen.set(idx === -1 ? rest : rest.slice(0, idx), idx !== -1);
        }
        for (const d of dirs) {
          if (!d.startsWith(prefix) || d === dk) continue;
          const first = d.slice(prefix.length).split('\\')[0];
          if (first && !seen.has(first)) seen.set(first, true);
        }
        return Array.from(seen.entries()).map(([name, isDir]) => ({ name, isDir }));
      },
      async mkdir(p: string) {
        ensureDir(p);
      },
      async copyFile(src: string, dst: string) {
        const entry = files.get(keyOf(src));
        if (!entry) throw new Error(`ENOENT: ${src}`);
        setFile(dst, entry.data);
      },
      async rename(src: string, dst: string) {
        const sk = keyOf(src);
        const entry = files.get(sk);
        if (entry) {
          files.delete(sk);
          setFile(dst, entry.data);
          return;
        }
        if (dirs.has(sk)) {
          const srcPrefix = `${sk}\\`;
          const dstNorm = normalize(dst, 'windows');
          ensureDir(dstNorm);
          for (const [k, v] of Array.from(files.entries())) {
            if (k.startsWith(srcPrefix)) {
              const rel = v.path.slice(srcPrefix.length);
              files.delete(k);
              setFile(`${dstNorm}\\${rel}`, v.data);
            }
          }
          dirs.delete(sk);
          return;
        }
        throw new Error(`ENOENT: ${src}`);
      },
      async remove(p: string) {
        const k = keyOf(p);
        files.delete(k);
        dirs.delete(k);
        const prefix = `${k}\\`;
        for (const fk of Array.from(files.keys())) if (fk.startsWith(prefix)) files.delete(fk);
        for (const dk of Array.from(dirs)) if (dk.startsWith(prefix)) dirs.delete(dk);
      },
    },
    async exec(cmd: string, args: string[]): Promise<ExecResult> {
      if (cmd === 'powershell' && args.join(' ').includes('Get-AuthenticodeSignature')) {
        return {
          code: 0,
          stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
          stderr: '',
        };
      }
      return { code: 0, stdout: '', stderr: '' };
    },
    env: {
      platform: 'windows',
      arch: 'x64',
      get: (n: string) => envMap[n.toUpperCase()],
      homeDir,
      appDataDir: `${homeDir}\\AppData\\Local`,
    },
    now: () => new Date('2026-12-06T06:00:00.000Z'),
    log: { debug() {}, info() {}, warn() {}, error() {} },
  };
}

function pe(machine = 0x8664, extra = 0): Uint8Array {
  const buf = new Uint8Array(0xa4);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  buf[0x80] = 0x50;
  buf[0x81] = 0x45;
  view.setUint16(0x84, machine, true);
  buf[0xa0] = extra;
  return buf;
}

function manifest(version: string): string {
  return JSON.stringify({
    name: 'WidevineCdm',
    version,
    platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
  });
}

describe('background watcher', () => {
  it('watches target and donor installDirs and triggers debounced repair when donor updates', async () => {
    vi.useFakeTimers();
    try {
      const deps = createTestDeps({
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe': pe(),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\chrome.dll': pe(),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json':
          manifest('4.10.3112.0'),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(0x8664, 1),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe': pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll':
          pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State':
          '{"updateclientdata":{"apps":{"oimompecagnajdejgnnjijobebaeigek":{}}}}',
      });

      await enable(deps, 'helium');

      const watchedDirs = new Map<string, (e: WatchEvent) => void>();
      const unwatchSpies: Array<ReturnType<typeof vi.fn>> = [];
      let changedCount = 0;

      const watcher = createBackgroundWatcher(deps, {
        debounceMs: 30_000,
        watchFn: async (paths, cb): Promise<UnwatchFn> => {
          const pathStr = Array.isArray(paths) ? paths[0] : paths;
          watchedDirs.set(pathStr, cb);
          const spy = vi.fn();
          unwatchSpies.push(spy);
          return spy;
        },
        onChange: () => {
          changedCount += 1;
        },
      });

      await watcher.refresh();
      expect(watchedDirs.has('C:\\Program Files\\Google\\Chrome\\Application')).toBe(true);
      expect(
        watchedDirs.has('C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application'),
      ).toBe(true);

      // Simulate donor update: new Chrome version folder with newer CDM 4.10.3112.1
      await deps.fs.mkdir(
        'C:\\Program Files\\Google\\Chrome\\Application\\159.0.0.1\\WidevineCdm\\_platform_specific\\win_x64',
      );
      await deps.fs.writeFile(
        'C:\\Program Files\\Google\\Chrome\\Application\\159.0.0.1\\chrome.dll',
        pe(),
      );
      await deps.fs.writeFile(
        'C:\\Program Files\\Google\\Chrome\\Application\\159.0.0.1\\WidevineCdm\\manifest.json',
        manifest('4.10.3112.1'),
      );
      await deps.fs.writeFile(
        'C:\\Program Files\\Google\\Chrome\\Application\\159.0.0.1\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll',
        pe(0x8664, 2),
      );

      // Trigger FS event on Chrome's installDir
      const chromeCb = watchedDirs.get('C:\\Program Files\\Google\\Chrome\\Application');
      chromeCb?.({ type: { create: { kind: 'folder' } }, paths: [], attrs: {} });

      // Before 30s debounce, Helium still has 4.10.3112.0
      await vi.advanceTimersByTimeAsync(15_000);
      expect((await config.load(deps)).bindings[0].installedCdmVersion).toBe('4.10.3112.0');

      // After 30s debounce, repair runs automatically and updates Helium to 4.10.3112.1
      await vi.advanceTimersByTimeAsync(15_500);
      await vi.waitFor(async () => {
        const updated = await listTargets(deps);
        expect(updated.targets[0].cdmVersion).toBe('4.10.3112.1');
        expect(changedCount).toBe(1);
      });

      await watcher.stop();
      expect(unwatchSpies.every((s) => s.mock.calls.length === 1)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
