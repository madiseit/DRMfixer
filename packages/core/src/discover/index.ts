import type { Deps } from '../deps';
import type { Browser } from '../model';
import { discoverGeckoTargets } from './gecko';
import { discoverLinux, discoverMac } from './unix';
import { discoverWindows } from './windows';

export { addCustom } from './custom';
export { discoverLinux, discoverMac } from './unix';
export { discoverWindows } from './windows';

export async function discover(deps: Deps): Promise<Browser[]> {
  switch (deps.env.platform) {
    case 'windows':
      return [...(await discoverWindows(deps)), ...(await discoverGeckoTargets(deps))];
    case 'macos':
      return discoverMac(deps);
    case 'linux':
      return discoverLinux(deps);
  }
}
