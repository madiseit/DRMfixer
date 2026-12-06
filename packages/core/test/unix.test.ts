import { describe, expect, it } from 'vitest';
import { discover, repair } from '../src';
import { createMemDeps } from './helpers/memDeps';

function elf(machine = 62): Uint8Array {
  const buf = new Uint8Array(64);
  buf.set([0x7f, 0x45, 0x4c, 0x46], 0);
  buf[4] = 2;
  buf[5] = 1;
  new DataView(buf.buffer).setUint16(18, machine, true);
  return buf;
}

function macho(cpu = 0x0100000c): Uint8Array {
  const buf = new Uint8Array(32);
  buf.set([0xcf, 0xfa, 0xed, 0xfe], 0);
  new DataView(buf.buffer).setInt32(4, cpu, true);
  return buf;
}

const MANIFEST = (os: string, arch: string, sub: string) =>
  JSON.stringify({
    name: 'WidevineCdm',
    version: '4.10.3112.0',
    platforms: [{ os, arch, sub_package_path: sub }],
  });

describe('discovery on macOS', () => {
  const chromeFw = '/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/158.0.8127.91';

  it('finds Chrome with the framework Widevine and a profile-based target', async () => {
    const deps = createMemDeps({
      platform: 'macos',
      arch: 'arm64',
      files: {
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome': macho(),
        [`${chromeFw}/Libraries/WidevineCdm/manifest.json`]: MANIFEST(
          'mac',
          'arm64',
          '_platform_specific/mac_arm64',
        ),
        [`${chromeFw}/Libraries/WidevineCdm/_platform_specific/mac_arm64/libwidevinecdm.dylib`]: macho(),
        '/Applications/Helium.app/Contents/MacOS/Helium': macho(),
        '/Applications/Helium.app/Contents/Frameworks/Helium Framework.framework/Versions/0.22.6.1/Libraries/x': 'x',
        '/Users/testuser/Library/Application Support/net.imput.helium/Local State': '{}',
        // не браузер: Electron-приложение
        '/Applications/Notes.app/Contents/Resources/app.asar': 'x',
        '/Applications/Notes.app/Contents/Frameworks/Electron Framework.framework/Versions/30.0.0/Libraries/x': 'x',
      },
      exec: async (cmd, args) => {
        if (cmd === 'codesign') {
          return { code: 0, stdout: '', stderr: 'TeamIdentifier=EQHXZ8M8AV' };
        }
        void args;
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    const found = await discover(deps);
    const ids = found.map((b) => b.id);
    expect(ids).toContain('chrome');
    expect(ids).toContain('helium');
    expect(ids.some((id) => id.startsWith('custom:'))).toBe(false);

    const chrome = found.find((b) => b.id === 'chrome');
    expect(chrome?.version).toBe('158.0.8127.91');
    expect(chrome?.versionDir).toBe(`${chromeFw}/Libraries`);
    expect(chrome?.arch).toBe('arm64');

    const helium = found.find((b) => b.id === 'helium');
    expect(helium?.userDataDir).toBe('/Users/testuser/Library/Application Support/net.imput.helium');
  });
});

describe('discovery and repair on Linux', () => {
  const files = {
    '/opt/google/chrome/chrome': elf(),
    '/opt/google/chrome/WidevineCdm/manifest.json': MANIFEST(
      'linux',
      'x64',
      '_platform_specific/linux_x64',
    ),
    '/opt/google/chrome/WidevineCdm/_platform_specific/linux_x64/libwidevinecdm.so': elf(),
    '/usr/lib/chromium/chromium': elf(),
    '/home/testuser/.config/chromium/Local State': '{}',
  };

  it('finds Chrome and Chromium installed under /opt and /usr/lib', async () => {
    const deps = createMemDeps({ platform: 'linux', files });
    const found = await discover(deps);
    expect(found.map((b) => b.id).sort()).toEqual(['chrome', 'chromium']);
    const chromium = found.find((b) => b.id === 'chromium');
    expect(chromium?.userDataDir).toBe('/home/testuser/.config/chromium');
    expect(chromium?.arch).toBe('x64');
  });

  it('copies the donor package into the target profile and writes the Linux hint file', async () => {
    const deps = createMemDeps({ platform: 'linux', files });
    const res = await repair(deps, {
      targetId: 'chromium',
      donorId: 'chrome',
      strategy: 'component',
      autoRepair: true,
    });
    expect(res.error).toBeUndefined();
    const root = '/home/testuser/.config/chromium/WidevineCdm';
    expect(await deps.fs.exists(`${root}/4.10.3112.0/manifest.json`)).toBe(true);
    expect(
      await deps.fs.exists(
        `${root}/4.10.3112.0/_platform_specific/linux_x64/libwidevinecdm.so`,
      ),
    ).toBe(true);
    expect(await deps.fs.exists(`${root}/latest-component-updated-widevine-cdm`)).toBe(true);
  });
});
