import { loadBrowserCatalog } from './catalog';
import { findDonorPackages, pickBest } from './cdm';
import { config, loadConfig, saveConfig } from './config';
import type { Deps } from './deps';
import { discoverGeckoSources } from './discover/gecko';
import { discover } from './discover/index';
import { collectBestCandidate, health } from './health';
import { detectStrategy, uninstall } from './install/index';
import { acquireLock } from './lock';
import type { Binding, Browser, CdmPackage, Health, Strategy } from './model';
import { BrowserInUseError } from './install/common';
import { closeBrowser, isRunning } from './process';
import { plan, repair, type RepairResult } from './repair';
import { listStored } from './store';

export * from './model';
export * from './deps';
export * from './paths';
export * from './version';
export * from './cdm';
export * from './signature';
export * from './store';
export * from './install/index';
export * from './process';
export { BrowserInUseError } from './install/common';
export * from './lock';
export * from './config';
export * from './health';
export * from './repair';
export * from './schedule/index';
export * from './selfinstall';
export { addCustom, discover } from './discover/index';
export { discoverGeckoSources } from './discover/gecko';

export interface ScanResult {
  targets: Browser[];
  donors: Array<Browser & { cdm: CdmPackage }>;
}

function isDonorOnlyCatalogId(id: string): boolean {
  const catalog = loadBrowserCatalog();
  return catalog.find((c) => c.id === id)?.roleHint === 'donor';
}

export async function scan(deps: Deps): Promise<ScanResult> {
  const browsers = await discover(deps);
  const cfg = await loadConfig(deps);
  const blocked = cfg.blockedCdmVersions ?? [];
  const boundIds = new Set(cfg.bindings.map((b) => b.targetId));

  const targets: Browser[] = [];
  const donors: Array<Browser & { cdm: CdmPackage }> = [];
  const geckoSources = await discoverGeckoSources(deps, blocked);

  for (const browser of browsers) {
    if (boundIds.has(browser.id)) {
      targets.push(browser);
      continue;
    }

    const pkgs = await findDonorPackages(deps, browser);
    const bundledPkgs = pkgs.filter((p) => p.source.kind === 'bundled');
    const bestBundled = pickBest(bundledPkgs, browser.arch, blocked);
    if (bestBundled) {
      const bestOverall = pickBest(pkgs, browser.arch, blocked) ?? bestBundled;
      donors.push({ ...browser, cdm: bestOverall });
    } else if (!isDonorOnlyCatalogId(browser.id)) {
      targets.push(browser);
    }
  }

  for (const g of geckoSources) {
    donors.push({ ...g.browser, cdm: g.cdm });
  }

  return { targets, donors };
}

export interface EnableOptions {
  donorId?: string;
  strategy?: Strategy;
  autoRepair?: boolean;
  onProgress?: (progress: number, step: string) => void;
}

export async function enable(
  deps: Deps,
  targetId: string,
  opts: EnableOptions = {},
): Promise<RepairResult> {
  const browsers = await discover(deps);
  const target = browsers.find((b) => b.id === targetId);
  if (!target) {
    throw new Error(`Target browser "${targetId}" not found`);
  }

  const strategy = opts.strategy ?? (await detectStrategy(deps, target));
  const cfg = await loadConfig(deps);

  const binding: Binding = {
    targetId,
    donorId: opts.donorId,
    strategy,
    autoRepair: opts.autoRepair ?? true,
  };

  const idx = cfg.bindings.findIndex((b) => b.targetId === targetId);
  if (idx >= 0) {
    cfg.bindings[idx] = binding;
  } else {
    cfg.bindings.push(binding);
  }
  await saveConfig(deps, cfg);

  const result = await repair(deps, binding, { onProgress: opts.onProgress });

  const latestCfg = await loadConfig(deps);
  const latestIdx = latestCfg.bindings.findIndex((b) => b.targetId === targetId);
  if (latestIdx >= 0) {
    latestCfg.bindings[latestIdx] = result.binding;
  } else {
    latestCfg.bindings.push(result.binding);
  }
  await saveConfig(deps, latestCfg);

  return result;
}

export interface DisableOptions {
  /** Закрыть запущенный браузер перед удалением (только после согласия пользователя). */
  closeBrowser?: boolean;
}

export async function disable(
  deps: Deps,
  targetId: string,
  opts: DisableOptions = {},
): Promise<void> {
  const lock = await acquireLock(deps, 'repair');
  try {
    const cfg = await loadConfig(deps);
    const binding = cfg.bindings.find((b) => b.targetId === targetId);
    const browsers = await discover(deps);
    const target = browsers.find((b) => b.id === targetId);

    if (target && (await isRunning(deps, target))) {
      if (!opts.closeBrowser) {
        // Ничего не трогаем: удаление «наполовину» оставило бы защиту сломанной.
        throw new BrowserInUseError(`${target.name} is running and holds the DRM files`);
      }
      const closed = await closeBrowser(deps, target);
      if (!closed.ok) {
        throw new BrowserInUseError(closed.error ?? `${target.name} is still running`);
      }
    }

    if (target) {
      const strategy = binding?.strategy ?? (await detectStrategy(deps, target));
      await uninstall(deps, target, strategy);
    }

    const nextBindings = cfg.bindings.filter((b) => b.targetId !== targetId);
    if (nextBindings.length !== cfg.bindings.length) {
      await saveConfig(deps, { ...cfg, bindings: nextBindings });
    }
  } finally {
    await lock.release();
  }
}

export async function blockCdmVersion(
  deps: Deps,
  version: string,
  reason: string,
): Promise<RepairResult[]> {
  const cfg = await loadConfig(deps);
  const blocked = new Set(cfg.blockedCdmVersions ?? []);
  blocked.add(version);
  cfg.blockedCdmVersions = Array.from(blocked);
  deps.log.warn('Blocked CDM version', { version, reason });
  await saveConfig(deps, cfg);

  const results: RepairResult[] = [];
  for (let i = 0; i < cfg.bindings.length; i += 1) {
    const b = cfg.bindings[i];
    const currentVer =
      b.installedCdmVersion ??
      (b.lastResult?.kind === 'ok' ? b.lastResult.cdmVersion : undefined);
    if (currentVer === version) {
      const res = await repair(deps, b);
      cfg.bindings[i] = res.binding;
      results.push(res);
    }
  }

  if (results.length > 0) {
    await saveConfig(deps, cfg);
  }
  return results;
}

export interface TargetStatus {
  browser: Browser;
  enabled: boolean;
  adopted?: boolean;
  health: Health;
  sourceName?: string;
  cdmVersion?: string;
  pendingRestart: boolean;
  /** Браузер сам скачал защищённое видео. Включение подставит проверенный модуль вместо него. */
  nativeDrm?: boolean;
}

export interface DonorSummary {
  browser: Browser;
  cdmVersion: string;
}

export interface ListTargetsResult {
  targets: TargetStatus[];
  donors: DonorSummary[];
  /** Браузеры, которым ничего не нужно: защищённое видео у них уже работает само. */
  withDrm: DonorSummary[];
  noSource: boolean;
}

export async function listTargets(deps: Deps): Promise<ListTargetsResult> {
  const browsers = await discover(deps);
  const cfg = await loadConfig(deps);
  const blocked = cfg.blockedCdmVersions ?? [];
  const bindingMap = new Map(cfg.bindings.map((b) => [b.targetId, b]));

  const targetBrowsers: Browser[] = [];
  const donors: DonorSummary[] = [];
  const geckoSources = await discoverGeckoSources(deps, blocked);
  const nativeGeckoIds = new Set(geckoSources.map((g) => g.browser.id));

  for (const browser of browsers) {
    if (bindingMap.has(browser.id)) {
      targetBrowsers.push(browser);
      continue;
    }

    const pkgs = await findDonorPackages(deps, browser);
    const bundledPkgs = pkgs.filter((p) => p.source.kind === 'bundled');
    const bestBundled = pickBest(bundledPkgs, browser.arch, blocked);
    if (bestBundled) {
      const bestOverall = pickBest(pkgs, browser.arch, blocked) ?? bestBundled;
      donors.push({ browser, cdmVersion: bestOverall.version });
    } else if (!isDonorOnlyCatalogId(browser.id)) {
      targetBrowsers.push(browser);
    }
  }

  for (const g of geckoSources) {
    donors.push({ browser: g.browser, cdmVersion: g.cdm.version });
  }

  let configDirty = false;
  const targets: TargetStatus[] = [];
  const withDrm: DonorSummary[] = [];

  for (const browser of targetBrowsers) {
    const binding = bindingMap.get(browser.id);
    const strategy = binding?.strategy ?? (await detectStrategy(deps, browser));
    const effectiveBinding: Binding = binding ?? {
      targetId: browser.id,
      strategy,
      autoRepair: false,
    };

    const best = await collectBestCandidate(deps, browsers, effectiveBinding, browser, blocked);
    let currentHealth = await health(deps, effectiveBinding, {
      browsers,
      bestAvailable: best,
      blockedVersions: blocked,
    });
    let pendingRestart = Boolean(binding?.pendingRestart);

    if (binding && pendingRestart) {
      const running = await isRunning(deps, browser);
      if (!running && (currentHealth.kind === 'ok' || currentHealth.kind === 'outdated')) {
        pendingRestart = false;
        binding.pendingRestart = false;
        configDirty = true;
      } else if (running && currentHealth.kind === 'ok') {
        currentHealth = { kind: 'needs-restart' };
      }
    }

    const adopted =
      !binding &&
      strategy === 'component' &&
      (currentHealth.kind === 'ok' || currentHealth.kind === 'outdated');
    // Неизвестный браузер, у которого защищённое видео уже работает (скачал сам): чинить нечего.
    if (adopted && browser.id.startsWith('custom:')) {
      withDrm.push({
        browser,
        cdmVersion:
          currentHealth.kind === 'ok'
            ? currentHealth.cdmVersion
            : currentHealth.kind === 'outdated'
              ? currentHealth.have
              : '',
      });
      continue;
    }
    // Gecko-браузер со своим рабочим модулем: подмена ничего не даёт, а сайты, которые
    // отказывают такому браузеру (DRM_PROXY_ERROR), модуль не исправит.
    if (!binding && browser.engine === 'gecko' && nativeGeckoIds.has(browser.id)) {
      const own = geckoSources.find((g) => g.browser.id === browser.id);
      if (own) {
        withDrm.push({ browser, cdmVersion: own.cdm.version });
        continue;
      }
    }
    const enabled = Boolean(binding) || adopted;

    const cdmVersion =
      currentHealth.kind === 'ok'
        ? currentHealth.cdmVersion
        : currentHealth.kind === 'outdated'
          ? currentHealth.have
          : binding?.installedCdmVersion;

    const bestDonorId =
      best && best.source.kind !== 'store' ? best.source.browserId : undefined;
    const sourceBrowser = effectiveBinding.donorId
      ? (browsers.find((b) => b.id === effectiveBinding.donorId) ??
          geckoSources.find((g) => g.browser.id === effectiveBinding.donorId)?.browser)
      : bestDonorId
        ? (browsers.find((b) => b.id === bestDonorId) ??
            geckoSources.find((g) => g.browser.id === bestDonorId)?.browser)
        : donors[0]?.browser;

    targets.push({
      browser,
      enabled,
      ...(adopted ? { adopted: true } : {}),
      health: currentHealth,
      sourceName: sourceBrowser?.name,
      cdmVersion,
      pendingRestart,
      ...(browser.engine === 'gecko' && !enabled && nativeGeckoIds.has(browser.id)
        ? { nativeDrm: true }
        : {}),
    });
  }

  if (configDirty) {
    await saveConfig(deps, cfg);
  }

  const stored = await listStored(deps, deps.env.arch);
  const validStored = stored.filter((s) => !blocked.includes(s.version));
  const noSource = donors.length === 0 && validStored.length === 0;

  return { targets, donors, withDrm, noSource };
}

export { config, plan, repair };
