import { describe, expect, it } from 'vitest';
import type { Browser, CdmPackage } from '../src/model';
import {
  NeedsElevationError,
  copyPackageAtomic,
  detectStrategy,
  importPackage,
  install,
  readCdmPackage,
  uninstall,
} from '../src';
import { LINUX_HINT_FILENAME } from '../src/install/component';
import { createMemDeps } from './helpers/memDeps';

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

function elf(machine = 0x3e, extra = 0): Uint8Array {
  const buf = new Uint8Array(0x40);
  const view = new DataView(buf.buffer);
  buf[0] = 0x7f;
  buf[1] = 0x45;
  buf[2] = 0x4c;
  buf[3] = 0x46;
  buf[4] = 2; // 64-bit
  buf[5] = 1; // little-endian
  view.setUint16(0x12, machine, true);
  buf[0x3f] = extra;
  return buf;
}

function winManifest(version: string): string {
  return JSON.stringify({
    name: 'WidevineCdm',
    version,
    platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
  });
}

function linuxManifest(version: string): string {
  return JSON.stringify({
    name: 'WidevineCdm',
    version,
    platforms: [{ os: 'linux', arch: 'x64', sub_package_path: '_platform_specific/linux_x64' }],
  });
}

function makeWinBrowser(overrides: Partial<Browser> = {}): Browser {
  return {
    id: 'helium',
    name: 'Helium',
    engine: 'chromium',
    exePath: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe',
    installDir: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application',
    versionDir: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1',
    version: '0.22.6.1',
    userDataDir: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data',
    arch: 'x64',
    processNames: ['chrome.exe'],
    ...overrides,
  };
}

function makeLinuxBrowser(overrides: Partial<Browser> = {}): Browser {
  return {
    id: 'chromium',
    name: 'Chromium',
    engine: 'chromium',
    exePath: '/opt/chromium/chrome',
    installDir: '/opt/chromium',
    versionDir: '/opt/chromium/130.0.0.0',
    version: '130.0.0.0',
    userDataDir: '/home/testuser/.config/chromium',
    arch: 'x64',
    processNames: ['chrome'],
    ...overrides,
  };
}

describe('install/common', () => {
  it('cleans up tmp directory when copy/rename fails', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Donor\\manifest.json': winManifest('4.10.3112.0'),
        'C:\\Donor\\_platform_specific\\win_x64\\widevinecdm.dll': pe(),
      },
    });
    const pkg = (await readCdmPackage(deps, 'C:\\Donor', {
      kind: 'bundled',
      browserId: 'chrome',
    })) as CdmPackage;

    const origRename = deps.fs.rename.bind(deps.fs);
    deps.fs.rename = async () => {
      throw new Error('simulated rename failure');
    };

    await expect(
      copyPackageAtomic(deps, pkg, 'x64', 'C:\\Target\\WidevineCdm\\4.10.3112.0'),
    ).rejects.toThrow('simulated rename failure');

    deps.fs.rename = origRename;
    const entries = await deps.fs.readDir('C:\\Target\\WidevineCdm');
    expect(entries.some((e) => e.name.includes('.tmp-'))).toBe(false);
    expect(await deps.fs.exists('C:\\Target\\WidevineCdm\\4.10.3112.0')).toBe(false);
  });

  it('throws NeedsElevationError on access denied errors', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Donor\\manifest.json': winManifest('4.10.3112.0'),
        'C:\\Donor\\_platform_specific\\win_x64\\widevinecdm.dll': pe(),
      },
    });
    const pkg = (await readCdmPackage(deps, 'C:\\Donor', {
      kind: 'bundled',
      browserId: 'chrome',
    })) as CdmPackage;

    for (const msg of ['EACCES: permission denied', 'os error 5', 'Access is denied']) {
      deps.fs.mkdir = async () => {
        throw new Error(msg);
      };
      await expect(
        copyPackageAtomic(deps, pkg, 'x64', 'C:\\Program Files\\Target\\WidevineCdm'),
      ).rejects.toBeInstanceOf(NeedsElevationError);
    }
  });
});

describe('install strategies & pruning', () => {
  it('installComponent (S1) prunes old OUR versions to keep=2 and preserves foreign versions', async () => {
    const deps = createMemDeps({
      files: {
        // Three donor packages
        'C:\\D1\\manifest.json': winManifest('4.10.3000.0'),
        'C:\\D1\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x8664, 1),
        'C:\\D2\\manifest.json': winManifest('4.10.3100.0'),
        'C:\\D2\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x8664, 2),
        'C:\\D3\\manifest.json': winManifest('4.10.3112.0'),
        'C:\\D3\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x8664, 3),
        // Foreign browser-managed version already in User Data
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.2500.0\\manifest.json':
          winManifest('4.10.2500.0'),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.2500.0\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(0x8664, 99),
      },
    });

    const target = makeWinBrowser();
    for (const dir of ['C:\\D1', 'C:\\D2', 'C:\\D3']) {
      const rawPkg = (await readCdmPackage(deps, dir, {
        kind: 'bundled',
        browserId: 'chrome',
      })) as CdmPackage;
      const stored = await importPackage(deps, rawPkg, 'x64');
      await install(deps, target, stored, 'component');
    }

    const root = `${target.userDataDir}\\WidevineCdm`;
    const dirs = (await deps.fs.readDir(root)).map((e) => e.name).sort();
    // 4.10.3000.0 (oldest OUR) pruned; 4.10.3100.0 + 4.10.3112.0 kept; foreign 4.10.2500.0 untouched
    expect(dirs).toEqual(['4.10.2500.0', '4.10.3100.0', '4.10.3112.0']);
    // No Linux hint file on Windows
    expect(await deps.fs.exists(`${root}\\${LINUX_HINT_FILENAME}`)).toBe(false);
  });

  it('writes Linux hint file only on linux and removes it on uninstall if pointing to removed dir', async () => {
    const deps = createMemDeps({
      platform: 'linux',
      files: {
        '/donor/manifest.json': linuxManifest('4.10.3112.0'),
        '/donor/_platform_specific/linux_x64/libwidevinecdm.so': elf(0x3e, 1),
      },
    });
    const target = makeLinuxBrowser();
    const rawPkg = (await readCdmPackage(deps, '/donor', {
      kind: 'bundled',
      browserId: 'chrome',
    })) as CdmPackage;
    const stored = await importPackage(deps, rawPkg, 'x64');

    const { destDir } = await install(deps, target, stored, 'component');
    expect(destDir).toBe('/home/testuser/.config/chromium/WidevineCdm/4.10.3112.0');

    const hintPath = '/home/testuser/.config/chromium/WidevineCdm/' + LINUX_HINT_FILENAME;
    expect(await deps.fs.exists(hintPath)).toBe(true);
    expect(JSON.parse(await deps.fs.readText(hintPath))).toEqual({ Path: destDir });

    await uninstall(deps, target, 'component');
    expect(await deps.fs.exists(destDir)).toBe(false);
    expect(await deps.fs.exists(hintPath)).toBe(false);
  });

  it('installs bundled (S2) and bundled-flat (S3) to their respective targets', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Donor\\manifest.json': winManifest('4.10.3112.0'),
        'C:\\Donor\\_platform_specific\\win_x64\\widevinecdm.dll': pe(),
      },
    });
    const target = makeWinBrowser();
    const pkg = (await readCdmPackage(deps, 'C:\\Donor', {
      kind: 'bundled',
      browserId: 'chrome',
    })) as CdmPackage;

    const resS2 = await install(deps, target, pkg, 'bundled');
    expect(resS2.destDir).toBe(`${target.versionDir}\\WidevineCdm`);
    expect(await deps.fs.exists(`${resS2.destDir}\\manifest.json`)).toBe(true);

    const resS3 = await install(deps, target, pkg, 'bundled-flat');
    expect(resS3.destDir).toBe(`${target.installDir}\\WidevineCdm`);
    expect(await deps.fs.exists(`${resS3.destDir}\\manifest.json`)).toBe(true);
  });

  it('uninstall removes only our store-matched copies and leaves foreign versions untouched', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Donor\\manifest.json': winManifest('4.10.3112.0'),
        'C:\\Donor\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x8664, 5),
        // Foreign version with different dll bytes
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.2900.0\\manifest.json':
          winManifest('4.10.2900.0'),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.2900.0\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(0x8664, 77),
      },
    });
    const target = makeWinBrowser();
    const rawPkg = (await readCdmPackage(deps, 'C:\\Donor', {
      kind: 'bundled',
      browserId: 'chrome',
    })) as CdmPackage;
    const stored = await importPackage(deps, rawPkg, 'x64');
    await install(deps, target, stored, 'component');

    await uninstall(deps, target, 'component');

    const root = `${target.userDataDir}\\WidevineCdm`;
    expect(await deps.fs.exists(`${root}\\4.10.3112.0`)).toBe(false);
    expect(await deps.fs.exists(`${root}\\4.10.2900.0`)).toBe(true);
  });
});

describe('detectStrategy', () => {
  it('returns component when Local State has Widevine component key without pv (real Helium fragment)', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State':
          JSON.stringify({
            updateclientdata: {
              apps: {
                oimompecagnajdejgnnjijobebaeigek: {
                  cohort: '1:0:',
                },
              },
            },
          }),
      },
    });

    expect(await detectStrategy(deps, makeWinBrowser())).toBe('component');
  });

  it('returns bundled when Local State has no Widevine component key', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State':
          JSON.stringify({
            updateclientdata: {
              apps: {
                someothercomponentid: { pv: '1.0.0' },
              },
            },
          }),
      },
    });

    expect(await detectStrategy(deps, makeWinBrowser())).toBe('bundled');
  });

  it('defaults to component when Local State is missing or unreadable', async () => {
    const deps = createMemDeps();
    expect(await detectStrategy(deps, makeWinBrowser())).toBe('component');
  });
});
