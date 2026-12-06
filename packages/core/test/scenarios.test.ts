import { describe, expect, it } from 'vitest';
import type { Binding, CdmPackage, Health } from '../src';
import {
  blockCdmVersion,
  config,
  disable,
  enable,
  importPackage,
  listTargets,
  readCdmPackage,
  repair,
} from '../src';
import { createMemDeps } from './helpers/memDeps';

import scenarioA from './scenarios/a-s2-target-updated.json';
import scenarioB from './scenarios/b-donor-newer-cdm.json';
import scenarioC from './scenarios/c-donor-removed-store.json';
import scenarioD from './scenarios/d-target-running.json';
import scenarioE from './scenarios/e-corrupt-rollback.json';
import scenarioF from './scenarios/f-already-ok.json';
import scenarioG from './scenarios/g-no-donors-store.json';
import scenarioH from './scenarios/h-enable-disable.json';
import scenarioI from './scenarios/i-chrome-running-helium-not.json';
import scenarioK from './scenarios/k-unsigned-ignored.json';
import scenarioL from './scenarios/l-equal-version-chrome-priority.json';
import scenarioM from './scenarios/m-block-cdm-version.json';
import scenarioN from './scenarios/n-adopt-manual-copy.json';
import scenarioO from './scenarios/o-webview2-fallback.json';
import scenarioP from './scenarios/p-gecko-gmp-fallback.json';
import scenarioR from './scenarios/r-no-source.json';

interface ScenarioSeed {
  version: string;
  dll: string;
}

interface ScenarioSpec {
  name: string;
  action?: string;
  blockVersion?: string;
  fault?: string;
  seedStore?: ScenarioSeed[];
  files: Record<string, string>;
  exec: Record<string, string>;
  signatures?: Record<string, string>;
  binding: Binding;
  expect: {
    before: Health;
    after: Health;
    changed: boolean;
    sourceName?: string;
    noSource?: boolean;
    exists?: string[];
    notExists?: string[];
  };
}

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

function expandContent(val: string): string | Uint8Array {
  if (val === '__PE_X64__') return pe(0x8664, 1);
  if (val === '__PE_X64_ALT__') return pe(0x8664, 2);
  return val;
}

const SCENARIOS: ScenarioSpec[] = [
  scenarioA as ScenarioSpec,
  scenarioB as ScenarioSpec,
  scenarioC as ScenarioSpec,
  scenarioD as ScenarioSpec,
  scenarioE as ScenarioSpec,
  scenarioF as ScenarioSpec,
  scenarioG as ScenarioSpec,
  scenarioH as ScenarioSpec,
  scenarioI as ScenarioSpec,
  scenarioK as ScenarioSpec,
  scenarioL as ScenarioSpec,
  scenarioM as ScenarioSpec,
  scenarioN as ScenarioSpec,
  scenarioO as ScenarioSpec,
  scenarioP as ScenarioSpec,
  scenarioR as ScenarioSpec,
];

describe('T6 & T6.1 repair & API scenarios', () => {
  for (const sc of SCENARIOS) {
    it(sc.name, async () => {
      const files: Record<string, string | Uint8Array> = {};
      for (const [k, v] of Object.entries(sc.files)) {
        files[k] = expandContent(v);
      }

      const deps = createMemDeps({
        files,
        exec: async (cmd, args) => {
          if (cmd === 'powershell') {
            const joined = args.join(' ');
            if (joined.includes('Get-AuthenticodeSignature')) {
              const match = /-LiteralPath '([^']+)'/.exec(joined);
              const litPath = match ? match[1].replace(/''/g, "'") : '';
              const sigMode = sc.signatures
                ? Object.entries(sc.signatures).find(([k]) =>
                    litPath.toLowerCase().includes(k.toLowerCase()),
                  )?.[1]
                : 'google';
              if (sigMode === 'unsigned') {
                return { code: 0, stdout: '', stderr: '' };
              }
              return {
                code: 0,
                stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
                stderr: '',
              };
            }
            for (const [procName, outPath] of Object.entries(sc.exec)) {
              if (joined.includes(`Name='${procName}'`)) {
                return { code: 0, stdout: `${outPath}\r\n`, stderr: '' };
              }
            }
          }
          return { code: 0, stdout: '', stderr: '' };
        },
      });

      if (sc.seedStore) {
        for (const seed of sc.seedStore) {
          const tmpSeed = `C:\\__seed\\${seed.version}`;
          await deps.fs.mkdir(`${tmpSeed}\\_platform_specific\\win_x64`);
          await deps.fs.writeFile(
            `${tmpSeed}\\manifest.json`,
            JSON.stringify({
              name: 'WidevineCdm',
              version: seed.version,
              platforms: [{ os: 'win', arch: 'x64', sub_package_path: '_platform_specific/win_x64' }],
            }),
          );
          await deps.fs.writeFile(
            `${tmpSeed}\\_platform_specific\\win_x64\\widevinecdm.dll`,
            expandContent(seed.dll),
          );
          const pkg = (await readCdmPackage(deps, tmpSeed, {
            kind: 'bundled',
            browserId: 'chrome',
          })) as CdmPackage;
          await importPackage(deps, pkg, 'x64');
          await deps.fs.remove(tmpSeed);
        }
      }

      if (sc.fault === 'corrupt-on-verify') {
        const origRename = deps.fs.rename.bind(deps.fs);
        let corruptedOnce = false;
        deps.fs.rename = async (src: string, dst: string) => {
          await origRename(src, dst);
          if (!corruptedOnce && dst.endsWith('\\WidevineCdm')) {
            corruptedOnce = true;
            await deps.fs.writeFile(
              `${dst}\\_platform_specific\\win_x64\\widevinecdm.dll`,
              'corrupted-after-install',
            );
          }
        };
      }

      if (sc.action === 'enable-disable') {
        const res = await enable(deps, sc.binding.targetId);
        expect(res.before).toEqual(sc.expect.before);
        expect(res.after).toEqual(sc.expect.after);
        expect(res.changed).toBe(sc.expect.changed);

        const listed = await listTargets(deps);
        expect(listed.targets.find((t) => t.browser.id === sc.binding.targetId)?.enabled).toBe(true);

        await disable(deps, sc.binding.targetId);
        const cfg = await config.load(deps);
        expect(cfg.bindings).toHaveLength(0);
      } else if (sc.action === 'adopt-enable-disable') {
        const beforeList = await listTargets(deps);
        const heliumBefore = beforeList.targets.find((t) => t.browser.id === sc.binding.targetId);
        expect(heliumBefore?.enabled).toBe(true);
        expect(heliumBefore?.adopted).toBe(true);

        const res = await enable(deps, sc.binding.targetId);
        expect(res.before).toEqual(sc.expect.before);
        expect(res.after).toEqual(sc.expect.after);
        expect(res.changed).toBe(sc.expect.changed);

        await disable(deps, sc.binding.targetId);
        const cfg = await config.load(deps);
        expect(cfg.bindings).toHaveLength(0);
      } else if (sc.action === 'block-version') {
        await enable(deps, sc.binding.targetId);
        const results = await blockCdmVersion(
          deps,
          sc.blockVersion ?? '',
          'eme-failed',
        );
        expect(results).toHaveLength(1);
        expect(results[0].before).toEqual(sc.expect.before);
        expect(results[0].after).toEqual(sc.expect.after);
        expect(results[0].changed).toBe(sc.expect.changed);
      } else if (sc.action === 'check-source') {
        const res = await enable(deps, sc.binding.targetId);
        expect(res.before).toEqual(sc.expect.before);
        expect(res.after).toEqual(sc.expect.after);
        expect(res.changed).toBe(sc.expect.changed);
        if (sc.expect.sourceName) {
          const listed = await listTargets(deps);
          expect(listed.targets.find((t) => t.browser.id === sc.binding.targetId)?.sourceName).toBe(
            sc.expect.sourceName,
          );
        }
      } else if (sc.action === 'no-source') {
        const listed = await listTargets(deps);
        expect(listed.noSource).toBe(sc.expect.noSource);
      } else {
        const res = await repair(deps, sc.binding);
        expect(res.before).toEqual(sc.expect.before);
        expect(res.after).toEqual(sc.expect.after);
        expect(res.changed).toBe(sc.expect.changed);
      }

      for (const p of sc.expect.exists ?? []) {
        expect(await deps.fs.exists(p), p).toBe(true);
      }
      for (const p of sc.expect.notExists ?? []) {
        expect(await deps.fs.exists(p)).toBe(false);
      }
    });
  }
});
