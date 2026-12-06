import { describe, expect, it } from 'vitest';
import { disable, enable, listTargets } from '../src';
import { createMemDeps } from './helpers/memDeps';

function pe(extra = 1): Uint8Array {
  const buf = new Uint8Array(0xa4);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  buf[0x80] = 0x50;
  buf[0x81] = 0x45;
  view.setUint16(0x84, 0x8664, true);
  buf[0xa0] = extra;
  return buf;
}

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application';
const PROFILES = 'C:\\Users\\TestUser\\AppData\\Roaming\\zen\\Profiles';
const PROFILE = `${PROFILES}\\abc.Default`;

function chromeFiles(): Record<string, string | Uint8Array> {
  return {
    [`${CHROME}\\chrome.exe`]: pe(),
    [`${CHROME}\\158.0.8127.91\\chrome.dll`]: pe(),
    [`${CHROME}\\158.0.8127.91\\WidevineCdm\\manifest.json`]:
      '{"name":"WidevineCdm","version":"4.10.3112.0","platforms":[{"os":"win","arch":"x64","sub_package_path":"_platform_specific/win_x64"}]}',
    [`${CHROME}\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll`]: pe(2),
    [`${CHROME}\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll.sig`]: 'sig',
  };
}

function zenFiles(): Record<string, string | Uint8Array> {
  return {
    'C:\\Program Files\\Zen Browser\\zen.exe': pe(),
    [`${PROFILE}\\prefs.js`]: '// prefs\n',
    [`${PROFILE}\\user.js`]: 'user_pref("my.own", true);\n',
    [`${PROFILES}\\unused.Profile\\times.json`]: '{}',
  };
}

describe('Zen без защищённого видео', () => {
  it('показывается целью, enable кладёт файлы и настройки, disable убирает только своё', async () => {
    const deps = createMemDeps({ files: { ...chromeFiles(), ...zenFiles() } });

    const before = await listTargets(deps);
    const zen = before.targets.find((t) => t.browser.id === 'zen');
    expect(zen?.browser.engine).toBe('gecko');
    expect(zen?.enabled).toBe(false);

    const res = await enable(deps, 'zen', { donorId: 'chrome' });
    expect(res.error).toBeUndefined();
    expect(res.after).toEqual({ kind: 'ok', cdmVersion: '4.10.3112.0' });

    const dir = `${PROFILE}\\gmp-widevinecdm\\4.10.3112.0`;
    expect(await deps.fs.exists(`${dir}\\widevinecdm.dll`)).toBe(true);
    expect(await deps.fs.exists(`${dir}\\widevinecdm.dll.sig`)).toBe(true);
    expect(await deps.fs.exists(`${dir}\\manifest.json`)).toBe(true);
    expect(await deps.fs.exists(`${PROFILES}\\unused.Profile\\gmp-widevinecdm`)).toBe(false);

    const userJs = await deps.fs.readText(`${PROFILE}\\user.js`);
    expect(userJs).toContain('user_pref("my.own", true);');
    expect(userJs).toContain('media.gmp-widevinecdm.version", "4.10.3112.0"');
    expect(userJs).toContain('media.eme.enabled", true');

    // Свои файлы Zen теперь не считаются донором, а сам он остаётся целью.
    const after = await listTargets(deps);
    const zenAfter = after.targets.find((t) => t.browser.id === 'zen');
    expect(zenAfter?.enabled).toBe(true);
    expect(after.donors.some((d) => d.browser.id === 'zen')).toBe(false);

    await disable(deps, 'zen');
    expect(await deps.fs.exists(`${dir}\\widevinecdm.dll`)).toBe(false);
    const cleaned = await deps.fs.readText(`${PROFILE}\\user.js`);
    expect(cleaned).toContain('my.own');
    expect(cleaned).not.toContain('DRMfixer');
  });

  it('Zen с собственным модулем виден в списке с пометкой nativeDrm и остаётся источником', async () => {
    const own = `${PROFILE}\\gmp-widevinecdm\\4.10.3112.0`;
    const deps = createMemDeps({
      files: {
        ...zenFiles(),
        [`${own}\\manifest.json`]:
          '{"name":"WidevineCdm","version":"4.10.3112.0","platforms":[{"os":"win","arch":"x64","sub_package_path":"_platform_specific/win_x64"}]}',
        [`${own}\\widevinecdm.dll`]: pe(3),
      },
    });
    const res = await listTargets(deps);
    const zen = res.targets.find((t) => t.browser.id === 'zen');
    expect(zen?.nativeDrm).toBe(true);
    expect(zen?.enabled).toBe(false);
    expect(res.donors.some((d) => d.browser.id === 'zen')).toBe(true);
  });
});

