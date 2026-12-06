import { describe, expect, it } from 'vitest';
import { validateCdmPackage } from '../src/cdm';
import type { CdmPackage } from '../src/model';
import { createMemDeps } from './helpers/memDeps';

function pe(machine: number): Uint8Array {
  const off = 0x80;
  const buf = new Uint8Array(off + 0x20);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, off, true);
  buf[off] = 0x50;
  buf[off + 1] = 0x45;
  view.setUint16(off + 4, machine, true);
  return buf;
}

const root = 'C:\\cdm\\4.10';
const pkg: CdmPackage = {
  root,
  version: '4.10.2830.0',
  archPaths: { x64: '_platform_specific\\win_x64' },
  source: { kind: 'component', browserId: 'chrome' },
};
const lib = `${root}\\_platform_specific\\win_x64\\widevinecdm.dll`;

describe('кэш проверки библиотеки', () => {
  it('второй раз не читает файл и не запускает проверку подписи', async () => {
    const base = createMemDeps({ files: { [lib]: pe(0x8664) } });
    let reads = 0;
    let execs = 0;
    const deps = {
      ...base,
      fs: {
        ...base.fs,
        async readFile(p: string) {
          reads++;
          return base.fs.readFile(p);
        },
      },
      async exec(cmd: string, args: string[]) {
        execs++;
        return base.exec(cmd, args);
      },
    };
    expect(await validateCdmPackage(deps, pkg, 'x64')).toEqual({ ok: true });
    const readsAfterFirst = reads;
    const execsAfterFirst = execs;
    expect(await validateCdmPackage(deps, pkg, 'x64')).toEqual({ ok: true });
    expect(reads).toBe(readsAfterFirst);
    expect(execs).toBe(execsAfterFirst);
  });

  it('без stat работает по-старому', async () => {
    const base = createMemDeps({ files: { [lib]: pe(0x8664) } });
    const fs = { ...base.fs, stat: undefined };
    const deps = { ...base, fs };
    expect(await validateCdmPackage(deps, pkg, 'x64')).toEqual({ ok: true });
  });

  it('несовпадение архитектуры остаётся отказом', async () => {
    const deps = createMemDeps({ files: { [lib]: pe(0xaa64) } });
    const res = await validateCdmPackage(deps, pkg, 'x64');
    expect(res.ok).toBe(false);
  });
});
