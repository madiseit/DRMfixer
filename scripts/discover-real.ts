import { discover } from '../packages/core/src/discover/index';
import { createNodeDeps } from './nodeDeps';

async function main(): Promise<void> {
  const deps = createNodeDeps();
  const browsers = await discover(deps);
  console.log(JSON.stringify(browsers, null, 2));
}

void main();
