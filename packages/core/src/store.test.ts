import { describe, expect, it } from 'vitest';
import { readCdmPackage } from './cdm';
import { bestStored, importPackage, listStored, prune, verifyStored } from './store';
import type { CdmPackage } from './model';
import { createMemDeps } from '../test/helpers/memDeps';

const STORE_ROOT = 'C:\\AppData\\DRMfixer\\cdm-store';

function makePe(machine: number): Uint8Array {
  const bytes = new Uint8Array(0xa0);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x4d;
  bytes[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  bytes[0x80] = 0x50;
  bytes[0x81] = 0x45;
  view.setUint16(0x84, machine, true);
  return bytes;
}

function packageFiles(
  version: string,
  license = `license-${version}`,
): Record<string, string | Uint8Array> {
  const root = `C:\\Sources\\${version}`;
  return {
    [`${root}\\manifest.json`]: JSON.stringify({
      name: 'WidevineCdm',
      version,
      platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
    }),
    [`${root}\\LICENSE`]: license,
    [`${root}\\_platform_specific\\win_x64\\widevinecdm.dll`]: makePe(0x8664),
  };
}

async function sourcePackage(
  deps: ReturnType<typeof createMemDeps>,
  version: string,
): Promise<CdmPackage> {
  const pkg = await readCdmPackage(deps, `C:\\Sources\\${version}`, {
    kind: 'bundled',
    browserId: 'chrome',
  });
  if (!pkg) throw new Error(`Failed to load source package ${version}`);
  return pkg;
}

function withCopyCounter() {
  const deps = createMemDeps({
    appDataDir: 'C:\\AppData',
    files: packageFiles('4.10.3112.0'),
  });
  let copies = 0;
  const copyFile = deps.fs.copyFile.bind(deps.fs);
  deps.fs.copyFile = async (source, destination) => {
    copies += 1;
    await copyFile(source, destination);
  };
  return { deps, copyCount: () => copies };
}

describe('cdm-store', () => {
  it('imports a validated package and lists it as a store package', async () => {
    const deps = createMemDeps({
      appDataDir: 'C:\\AppData',
      files: packageFiles('4.10.3112.0'),
    });

    const stored = await importPackage(deps, await sourcePackage(deps, '4.10.3112.0'), 'x64');

    expect(stored.root).toBe(`${STORE_ROOT}\\4.10.3112.0\\x64`);
    expect(stored.source).toEqual({ kind: 'store' });
    expect(await verifyStored(deps, stored)).toBe(true);
    expect(await listStored(deps, 'x64')).toEqual([stored]);
    expect((await bestStored(deps, 'x64'))?.version).toBe('4.10.3112.0');
  });

  it('does not copy files again when the existing import still matches', async () => {
    const { deps, copyCount } = withCopyCounter();
    const pkg = await sourcePackage(deps, '4.10.3112.0');

    const first = await importPackage(deps, pkg, 'x64');
    const firstCount = copyCount();
    const second = await importPackage(deps, pkg, 'x64');

    expect(firstCount).toBeGreaterThan(0);
    expect(copyCount()).toBe(firstCount);
    expect(second.root).toBe(first.root);
  });

  it('detects a corrupted stored file', async () => {
    const deps = createMemDeps({
      appDataDir: 'C:\\AppData',
      files: packageFiles('4.10.3112.0'),
    });
    const stored = await importPackage(deps, await sourcePackage(deps, '4.10.3112.0'), 'x64');
    await deps.fs.writeFile(`${stored.root}\\LICENSE`, 'modified');

    expect(await verifyStored(deps, stored)).toBe(false);
    expect(await listStored(deps, 'x64')).toEqual([]);
  });

  it('prunes old versions and keeps the newest requested count', async () => {
    const versions = ['4.8.0.0', '4.10.0.0', '4.9.9.0', '4.11.0.0'];
    const files = Object.assign({}, ...versions.map((version) => packageFiles(version)));
    const deps = createMemDeps({ appDataDir: 'C:\\AppData', files });
    for (const version of versions) {
      await importPackage(deps, await sourcePackage(deps, version), 'x64');
    }

    await prune(deps, 'x64');

    expect((await listStored(deps, 'x64')).map((pkg) => pkg.version)).toEqual([
      '4.9.9.0',
      '4.10.0.0',
      '4.11.0.0',
    ]);
    expect(await deps.fs.exists(`${STORE_ROOT}\\4.8.0.0`)).toBe(false);
  });

  it('ignores abandoned temporary folders and removes them before the next import', async () => {
    const versions = ['4.10.3112.0', '4.11.0.0'];
    const deps = createMemDeps({
      appDataDir: 'C:\\AppData',
      files: Object.assign({}, ...versions.map((version) => packageFiles(version))),
    });
    await importPackage(deps, await sourcePackage(deps, versions[0]), 'x64');
    const abandonedTmp = `${STORE_ROOT}\\4.11.0.0\\x64.tmp-abandoned`;
    await deps.fs.mkdir(abandonedTmp);
    await deps.fs.writeFile(`${abandonedTmp}\\partial`, 'partial');

    expect((await listStored(deps, 'x64')).map((pkg) => pkg.version)).toEqual([versions[0]]);
    expect(await deps.fs.exists(abandonedTmp)).toBe(true);

    await importPackage(deps, await sourcePackage(deps, versions[1]), 'x64');

    expect(await deps.fs.exists(abandonedTmp)).toBe(false);
    expect((await listStored(deps, 'x64')).map((pkg) => pkg.version)).toEqual(versions);
  });

  it('replaces an imported package when a source file changes', async () => {
    const { deps, copyCount } = withCopyCounter();
    const pkg = await sourcePackage(deps, '4.10.3112.0');
    const first = await importPackage(deps, pkg, 'x64');
    const initialCopies = copyCount();

    await deps.fs.writeFile(`${pkg.root}\\LICENSE`, 'updated license');
    const second = await importPackage(deps, pkg, 'x64');

    expect(copyCount()).toBeGreaterThan(initialCopies);
    expect(await deps.fs.readText(`${second.root}\\LICENSE`)).toBe('updated license');
    expect(await verifyStored(deps, second)).toBe(true);
    expect(first.root).toBe(second.root);
  });
});
