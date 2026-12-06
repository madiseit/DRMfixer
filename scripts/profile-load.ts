// Замер listTargets на реальной машине (только чтение): сколько уходит на каждую внешнюю команду и чтение файлов.
import { listTargets } from '../packages/core/src/index';
import type { Deps } from '../packages/core/src/deps';
import { createNodeDeps } from './nodeDeps';

async function main(): Promise<void> {
  const base = createNodeDeps();
  const execLog: { cmd: string; ms: number; arg: string }[] = [];
  let readBytes = 0;
  let readMs = 0;

  const deps: Deps = {
    ...base,
    fs: {
      ...base.fs,
      async readFile(p: string) {
        const t = performance.now();
        const data = await base.fs.readFile(p);
        readMs += performance.now() - t;
        readBytes += data.byteLength;
        return data;
      },
    },
    async exec(cmd, args) {
      const t = performance.now();
      const res = await base.exec(cmd, args);
      execLog.push({ cmd, ms: Math.round(performance.now() - t), arg: args.join(' ').slice(0, 70) });
      return res;
    },
  };

  const t0 = performance.now();
  const res = await listTargets(deps);
  const total = Math.round(performance.now() - t0);

  console.log(`listTargets: ${total} ms, targets=${res.targets.length}, donors=${res.donors.length}`);
  console.log(`readFile: ${Math.round(readBytes / 1048576)} MB in ${Math.round(readMs)} ms`);
  const byCmd = new Map<string, { n: number; ms: number }>();
  for (const e of execLog) {
    const k = e.cmd;
    const cur = byCmd.get(k) ?? { n: 0, ms: 0 };
    cur.n += 1;
    cur.ms += e.ms;
    byCmd.set(k, cur);
  }
  for (const [k, v] of byCmd) console.log(`exec ${k}: ${v.n} calls, ${v.ms} ms total`);
  const slow = [...execLog].sort((a, b) => b.ms - a.ms).slice(0, 6);
  for (const e of slow) console.log(`  slow: ${e.ms} ms ${e.cmd} ${e.arg}`);
}

void main();
