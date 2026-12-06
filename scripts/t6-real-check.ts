import {
  detectStrategy,
  discover,
  discoverGeckoSources,
  findDonorPackages,
  join,
  listTargets,
  plan,
  verifySignature,
} from '../packages/core/src/index';
import { createNodeDeps } from './nodeDeps';

async function main(): Promise<void> {
  const deps = createNodeDeps();
  const browsers = await discover(deps);
  const geckoSources = await discoverGeckoSources(deps);

  const signatureChecks: Array<{
    id: string;
    name: string;
    version: string;
    dllPath: string;
    signature: unknown;
  }> = [];

  for (const b of browsers) {
    const pkgs = await findDonorPackages(deps, b);
    for (const pkg of pkgs) {
      const subPath = pkg.archPaths[b.arch];
      if (!subPath) continue;
      const dllPath = join(pkg.root, subPath, 'widevinecdm.dll');
      signatureChecks.push({
        id: b.id,
        name: b.name,
        version: pkg.version,
        dllPath,
        signature: await verifySignature(deps, dllPath),
      });
    }
  }

  for (const g of geckoSources) {
    const subPath = g.cdm.archPaths[g.browser.arch];
    if (!subPath) continue;
    const dllPath = join(g.cdm.root, subPath, 'widevinecdm.dll');
    signatureChecks.push({
      id: g.browser.id,
      name: g.browser.name,
      version: g.cdm.version,
      dllPath,
      signature: await verifySignature(deps, dllPath),
    });
  }

  const listed = await listTargets(deps);
  const helium = listed.targets.find((t) => t.browser.id === 'helium');

  const heliumPlan = helium
    ? await plan(deps, {
        targetId: helium.browser.id,
        strategy: await detectStrategy(deps, helium.browser),
        autoRepair: true,
      })
    : null;

  console.log(
    JSON.stringify(
      {
        signatureChecks,
        listTargets: listed,
        heliumPlan,
      },
      null,
      2,
    ),
  );
}

void main();
