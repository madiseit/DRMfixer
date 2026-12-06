import { spawnSync } from 'node:child_process';
import * as path from 'node:path';
import process from 'node:process';
import { discover } from '../packages/core/src/discover/index';
import { createNodeDeps } from './nodeDeps';

async function main(): Promise<void> {
  const deps = createNodeDeps();
  const browsers = await discover(deps);

  if (browsers.length === 0) {
    console.log('No browsers discovered to export icons for.');
    return;
  }

  const outDir = path.resolve(process.cwd(), 'app', 'public', 'dev-icons');
  const pairs = browsers.map((b) => `${b.id}=${b.exePath}`);
  const tauriDir = path.resolve(process.cwd(), 'app', 'src-tauri');

  const res = spawnSync('cargo', ['run', '--example', 'export_icons', '--', outDir, ...pairs], {
    cwd: tauriDir,
    stdio: 'inherit',
  });

  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

void main();
