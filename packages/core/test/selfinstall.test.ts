import { describe, expect, it } from 'vitest';
import {
  config,
  enable,
  selfInstall,
  selfInstallPath,
  selfUninstall,
} from '../src';
import { createMemDeps } from './helpers/memDeps';

function pe(machine = 0x8664): Uint8Array {
  const buf = new Uint8Array(0xa4);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  buf[0x80] = 0x50;
  buf[0x81] = 0x45;
  view.setUint16(0x84, machine, true);
  return buf;
}

describe('selfinstall', () => {
  it('copies exe atomically when launched from Downloads and skips if already in place', async () => {
    const exeBytes = new Uint8Array([0x4d, 0x5a, 1, 2, 3, 4]);
    const downloadsExe = 'C:\\Users\\TestUser\\Downloads\\DRMfixer.exe';
    const deps = createMemDeps({
      files: {
        [downloadsExe]: exeBytes,
      },
      exec: async () => ({ code: 0, stdout: '', stderr: '' }),
    });

    const res1 = await selfInstall(deps, downloadsExe);
    expect(res1.copied).toBe(true);
    expect(res1.exePath).toBe(selfInstallPath(deps));
    expect(await deps.fs.readFile(res1.exePath)).toEqual(exeBytes);

    // Running from installed path does not re-copy
    const res2 = await selfInstall(deps, res1.exePath);
    expect(res2.copied).toBe(false);
  });

  it('throws if another instance is running from the target self-install path', async () => {
    const downloadsExe = 'C:\\Users\\TestUser\\Downloads\\DRMfixer.exe';
    const deps = createMemDeps({
      files: { [downloadsExe]: new Uint8Array([0x4d, 0x5a]) },
      exec: async (cmd, args) => {
        if (cmd === 'powershell' && args.join(' ').includes("Name='DRMfixer.exe'")) {
          return {
            code: 0,
            stdout: `${selfInstallPath(deps)}\r\n`,
            stderr: '',
          };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    await expect(selfInstall(deps, downloadsExe)).rejects.toThrow('already running');
  });

  it('selfUninstall removes schedule, installed exe, config, and purges DRM when requested', async () => {
    let scheduleRemoved = false;
    const downloadsExe = 'C:\\Users\\TestUser\\Downloads\\DRMfixer.exe';
    const deps = createMemDeps({
      files: {
        [downloadsExe]: new Uint8Array([0x4d, 0x5a]),
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe': pe(),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\chrome.dll': pe(),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json':
          JSON.stringify({
            name: 'WidevineCdm',
            version: '4.10.3112.0',
            platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
          }),
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll':
          pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe': pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll':
          pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State':
          '{"updateclientdata":{"apps":{"oimompecagnajdejgnnjijobebaeigek":{}}}}',
        'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\logs\\DRMfixer.log': 'log line',
      },
      exec: async (cmd, args) => {
        const joined = args.join(' ');
        if (cmd === 'powershell' && joined.includes('Get-AuthenticodeSignature')) {
          return {
            code: 0,
            stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
            stderr: '',
          };
        }
        if (cmd === 'powershell' && joined.includes('schtasks /Delete')) {
          scheduleRemoved = true;
          return { code: 0, stdout: 'SUCCESS', stderr: '' };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    await selfInstall(deps, downloadsExe);
    await enable(deps, 'helium');
    await config.save(deps, await config.load(deps));

    await selfUninstall(deps, { purgeDrm: true });

    expect(scheduleRemoved).toBe(true);
    expect(await deps.fs.exists(selfInstallPath(deps))).toBe(false);
    expect(
      await deps.fs.exists(
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.3112.0\\manifest.json',
      ),
    ).toBe(false);
    // Logs preserved when removeLogs is not set
    expect(
      await deps.fs.exists('C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\logs\\DRMfixer.log'),
    ).toBe(true);
  });
});
