import { describe, expect, it } from 'vitest';
import type { Browser, CdmPackage } from './model';
import {
  findDonorPackages,
  listPackageFiles,
  pickBest,
  readCdmPackage,
  validateCdmPackage,
} from './cdm';
import { createMemDeps } from '../test/helpers/memDeps';

function pe(machine: number): Uint8Array {
  const buf = new Uint8Array(0xa0);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  buf[0x80] = 0x50;
  buf[0x81] = 0x45;
  view.setUint16(0x84, machine, true);
  return buf;
}

function manifest(version = '4.10.3112.0'): string {
  return JSON.stringify({
    name: 'WidevineCdm',
    version,
    platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
  });
}

describe('CdmPackage', () => {
  it('reads and validates a package', async () => {
    const deps = createMemDeps({
      files: {
        'C:\\CDM\\manifest.json': manifest(),
        'C:\\CDM\\LICENSE': 'license',
        'C:\\CDM\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x8664),
      },
    });

    const pkg = await readCdmPackage(deps, 'C:\\CDM', { kind: 'store' });
    expect(pkg?.version).toBe('4.10.3112.0');
    expect(pkg?.archPaths.x64).toBe('_platform_specific/win_x64');
    expect(await validateCdmPackage(deps, pkg as CdmPackage, 'x64')).toEqual({ ok: true });
    expect((await listPackageFiles(deps, 'C:\\CDM')).sort()).toEqual([
      'LICENSE',
      '_platform_specific/win_x64/widevinecdm.dll',
      'manifest.json',
    ]);
  });

  it('rejects bad JSON, wrong name, missing library, and wrong arch', async () => {
    const badJson = createMemDeps({ files: { 'C:\\CDM\\manifest.json': '{' } });
    expect(await readCdmPackage(badJson, 'C:\\CDM', { kind: 'store' })).toBeNull();

    const wrongName = createMemDeps({
      files: {
        'C:\\CDM\\manifest.json': JSON.stringify({
          name: 'Other',
          version: '1.0.0.0',
          platforms: [],
        }),
      },
    });
    expect(await readCdmPackage(wrongName, 'C:\\CDM', { kind: 'store' })).toBeNull();

    const missing = createMemDeps({ files: { 'C:\\CDM\\manifest.json': manifest() } });
    const missingPkg = await readCdmPackage(missing, 'C:\\CDM', { kind: 'store' });
    expect(missingPkg).not.toBeNull();
    expect((await validateCdmPackage(missing, missingPkg as CdmPackage, 'x64')).ok).toBe(false);

    const wrongArch = createMemDeps({
      files: {
        'C:\\CDM\\manifest.json': manifest(),
        'C:\\CDM\\_platform_specific\\win_x64\\widevinecdm.dll': pe(0x014c),
      },
    });
    const wrongPkg = await readCdmPackage(wrongArch, 'C:\\CDM', { kind: 'store' });
    expect((await validateCdmPackage(wrongArch, wrongPkg as CdmPackage, 'x64')).ok).toBe(false);
  });

  it('picks the maximum version for the requested arch', () => {
    const make = (version: string): CdmPackage => ({
      root: `C:\\${version}`,
      version,
      archPaths: { x64: '_platform_specific/win_x64' },
      source: { kind: 'store' },
    });
    expect(pickBest([make('4.10.1.0'), make('4.11.0.0'), make('4.9.999.0')], 'x64')?.version).toBe(
      '4.11.0.0',
    );
    expect(pickBest([make('4.10.1.0')], 'arm64')).toBeNull();
  });

  it('finds bundled and component packages for one browser', async () => {
    const browser: Browser = {
      id: 'chrome',
      name: 'Google Chrome',
      engine: 'chromium',
      exePath: 'C:\\Chrome\\Application\\chrome.exe',
      installDir: 'C:\\Chrome\\Application',
      versionDir: 'C:\\Chrome\\Application\\158.0.8127.91',
      version: '158.0.8127.91',
      userDataDir: 'C:\\Chrome\\User Data',
      arch: 'x64',
      processNames: ['chrome.exe'],
    };
    const deps = createMemDeps({
      files: {
        'C:\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json': manifest('4.10.1.0'),
        'C:\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(0x8664),
        'C:\\Chrome\\User Data\\WidevineCdm\\4.10.3112.0\\manifest.json': manifest('4.10.3112.0'),
        'C:\\Chrome\\User Data\\WidevineCdm\\4.10.3112.0\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(0x8664),
      },
    });

    const pkgs = await findDonorPackages(deps, browser);
    expect(pkgs.map((pkg) => pkg.source.kind).sort()).toEqual(['bundled', 'component']);
  });
});
