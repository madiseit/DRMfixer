import { describe, expect, it } from 'vitest';
import { createMemDeps } from './helpers/memDeps';

describe('memDeps', () => {
  it('supports basic fs operations, binary files, and exec', async () => {
    const bin = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json':
          '{"name":"WidevineCdm","version":"4.10.3112.0"}',
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll':
          bin,
      },
      exec: async (cmd, args) => ({
        code: 0,
        stdout: `${cmd}:${args.join(',')}`,
        stderr: '',
      }),
    });

    expect(
      await deps.fs.exists(
        'C:/Program Files/Google/Chrome/Application/158.0.8127.91/WidevineCdm/manifest.json',
      ),
    ).toBe(true);

    const text = await deps.fs.readText(
      'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json',
    );
    expect(JSON.parse(text).version).toBe('4.10.3112.0');

    const readBin = await deps.fs.readFile(
      'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\_platform_specific\\win_x64\\widevinecdm.dll',
    );
    expect(readBin).toEqual(bin);

    const dirEntries = await deps.fs.readDir(
      'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm',
    );
    expect(dirEntries).toEqual(
      expect.arrayContaining([
        { name: 'manifest.json', isDir: false },
        { name: '_platform_specific', isDir: true },
      ]),
    );

    await deps.fs.mkdir('C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp');
    await deps.fs.copyFile(
      'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\WidevineCdm\\manifest.json',
      'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp\\manifest.json',
    );
    await deps.fs.rename(
      'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp\\manifest.json',
      'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp\\manifest.renamed.json',
    );
    expect(
      await deps.fs.exists(
        'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp\\manifest.renamed.json',
      ),
    ).toBe(true);

    await deps.fs.remove('C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp');
    await deps.fs.remove('C:\\does\\not\\exist'); // should not throw
    expect(await deps.fs.exists('C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\tmp')).toBe(false);

    const res = await deps.exec('tasklist', ['/fo', 'csv']);
    expect(res.code).toBe(0);
    expect(res.stdout).toBe('tasklist:/fo,csv');
  });
});
