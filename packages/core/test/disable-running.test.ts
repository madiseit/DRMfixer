import { describe, expect, it } from 'vitest';
import { BrowserInUseError, config, disable, repair } from '../src';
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

const HELIUM_CDM =
  'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.3112.0\\manifest.json';

function makeDeps(state: { running: boolean }) {
  return createMemDeps({
    files: {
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
      'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll': pe(),
      'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State': '{}',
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
      if (state.running && cmd === 'powershell' && joined.includes("Name='chrome.exe'")) {
        const line = joined.includes('ProcessId')
          ? '4242|C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n'
          : 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n';
        return { code: 0, stdout: line, stderr: '' };
      }
      if (cmd === 'taskkill') {
        state.running = false;
      }
      return { code: 0, stdout: '', stderr: '' };
    },
  });
}

describe('disable while the browser is running', () => {
  it('refuses without touching files, then closes the browser and removes DRM on request', async () => {
    const state = { running: false };
    const deps = makeDeps(state);

    const binding = { targetId: 'helium', strategy: 'component' as const, autoRepair: true };
    const res = await repair(deps, binding);
    expect(res.error).toBeUndefined();
    const cfg = config.default();
    cfg.bindings.push(res.binding);
    await config.save(deps, cfg);
    expect(await deps.fs.exists(HELIUM_CDM)).toBe(true);

    state.running = true;
    await expect(disable(deps, 'helium')).rejects.toBeInstanceOf(BrowserInUseError);
    expect(await deps.fs.exists(HELIUM_CDM)).toBe(true);
    expect((await config.load(deps)).bindings).toHaveLength(1);

    await disable(deps, 'helium', { closeBrowser: true });
    expect(state.running).toBe(false);
    expect(await deps.fs.exists(HELIUM_CDM)).toBe(false);
    expect((await config.load(deps)).bindings).toHaveLength(0);
  });
});
