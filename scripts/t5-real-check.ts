import { discover } from '../packages/core/src/discover/index';
import { detectStrategy, isRunning } from '../packages/core/src/index';
import { createNodeDeps } from './nodeDeps';

async function main(): Promise<void> {
  const deps = createNodeDeps();
  const browsers = await discover(deps);
  const targets = browsers.filter((b) => b.id === 'helium' || b.id === 'chrome');

  const results = await Promise.all(
    targets.map(async (b) => ({
      id: b.id,
      name: b.name,
      version: b.version,
      installDir: b.installDir,
      strategy: await detectStrategy(deps, b),
      running: await isRunning(deps, b),
    })),
  );

  console.log(JSON.stringify(results, null, 2));
}

void main();
