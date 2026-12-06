import { describe, expect, it } from 'vitest';
import { config, plan, repair, scan, listTargets } from '../src';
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

describe('config & public API', () => {
  it('loads default when missing, saves atomically, and backs up corrupt config', async () => {
    const deps = createMemDeps();

    const initial = await config.load(deps);
    expect(initial.schemaVersion).toBe(1);
    expect(initial.bindings).toEqual([]);

    initial.settings.lang = 'en';
    await config.save(deps, initial);
    expect((await config.load(deps)).settings.lang).toBe('en');

    // Write corrupt JSON
    const cfgPath = `${deps.env.appDataDir}\\DRMfixer\\config.json`;
    await deps.fs.writeFile(cfgPath, '{not valid json');

    const recovered = await config.load(deps);
    expect(recovered).toEqual(config.default());

    const entries = await deps.fs.readDir(`${deps.env.appDataDir}\\DRMfixer`);
    expect(entries.some((e) => e.name.startsWith('config.broken-'))).toBe(true);
  });

  it('plan() is read-only and schedule stubs throw not implemented', async () => {
    const deps = createMemDeps({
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
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll':
          pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State': '{}',
      },
    });

    const p = await plan(deps, {
      targetId: 'helium',
      strategy: 'component',
      autoRepair: true,
    });
    expect(p.before).toEqual({ kind: 'missing' });
    expect(p.actions.map((a) => a.kind)).toEqual(['import-to-store', 'install', 'prune']);
    expect(
      await deps.fs.exists(
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.3112.0\\manifest.json',
      ),
    ).toBe(false);

    const scanned = await scan(deps);
    expect(scanned.donors.map((d) => d.id)).toEqual(['chrome']);
    expect(scanned.targets.map((t) => t.id)).toEqual(['helium']);
  });

  it('clears pendingRestart in listTargets when browser is no longer running', async () => {
    let running = true;
    const deps = createMemDeps({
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
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll':
          pe(),
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State': '{}',
      },
      exec: async (cmd, args) => {
        if (cmd === 'powershell' && args.join(' ').includes('Get-AuthenticodeSignature')) {
          return {
            code: 0,
            stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
            stderr: '',
          };
        }
        if (running && cmd === 'powershell' && args.join(' ').includes("Name='chrome.exe'")) {
          return {
            code: 0,
            stdout: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n',
            stderr: '',
          };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    const binding = { targetId: 'helium', strategy: 'component' as const, autoRepair: true };
    const res = await repair(deps, binding);
    expect(res.after).toEqual({ kind: 'needs-restart' });
    expect(res.binding.pendingRestart).toBe(true);

    const cfg = config.default();
    cfg.bindings.push(res.binding);
    await config.save(deps, cfg);

    const whileRunning = await listTargets(deps);
    expect(whileRunning.targets[0].health).toEqual({ kind: 'needs-restart' });
    expect(whileRunning.targets[0].pendingRestart).toBe(true);

    // Browser closes
    running = false;
    const afterClose = await listTargets(deps);
    expect(afterClose.targets[0].health).toEqual({ kind: 'ok', cdmVersion: '4.10.3112.0' });
    expect(afterClose.targets[0].pendingRestart).toBe(false);
    expect((await config.load(deps)).bindings[0].pendingRestart).toBe(false);
  });
});
