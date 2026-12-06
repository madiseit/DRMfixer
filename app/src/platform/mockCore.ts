import { MOCK_DONORS, MOCK_TARGETS } from '@/screens/mockData';
import {
  CoreActionError,
  translateCoreError,
  type CoreApi,
  type CoreErrorCode,
  type CoreLoadResult,
  type CoreSettings,
  type DonorView,
  type TargetView,
} from './coreApi';

export type MockScenario =
  | 'default'
  | 'ok'
  | 'needs-restart'
  | 'elevation'
  | 'nosource'
  | 'empty'
  | 'failed'
  | 'adopted'
  | 'running'
  | 'loading'
  | 'loadfail';

export function readMockScenario(): MockScenario {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return 'default';
  const raw = new URLSearchParams(window.location.search).get('mock')?.toLowerCase();
  switch (raw) {
    case 'ok':
    case 'success':
      return 'ok';
    case 'needs-restart':
      return 'needs-restart';
    case 'elevation':
      return 'elevation';
    case 'nosource':
    case 'no-donors':
      return 'nosource';
    case 'empty':
      return 'empty';
    case 'failed':
      return 'failed';
    case 'adopted':
      return 'adopted';
    case 'running':
      return 'running';
    case 'loading':
      return 'loading';
    case 'loadfail':
    case 'load-fail':
      return 'loadfail';
    default:
      return 'default';
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function basenameFromExe(exePath: string): string {
  const parts = exePath.replace(/\//g, '\\').split('\\').filter(Boolean);
  const file = parts[parts.length - 1] ?? 'Custom Browser';
  const clean = file.replace(/\.exe$/i, '');
  if (!clean) return 'Custom Browser';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function buildInitialState(
  scenario: MockScenario,
  lang: CoreSettings['lang'],
): { targets: TargetView[]; donors: DonorView[]; noSource: boolean } {
  const baseDonors: DonorView[] = MOCK_DONORS.map((d) => ({ ...d }));
  const baseTargets: TargetView[] = MOCK_TARGETS.map((t) => ({ ...t }));

  if (scenario === 'nosource') {
    return {
      donors: [],
      noSource: true,
      targets: baseTargets.map((t) => ({ ...t, sourceName: undefined })),
    };
  }

  if (scenario === 'empty') {
    return {
      donors: baseDonors,
      noSource: false,
      targets: [],
    };
  }

  if (scenario === 'needs-restart') {
    return {
      donors: baseDonors,
      noSource: false,
      targets: baseTargets.map((t) =>
        t.id === 'helium' ? { ...t, status: 'needs-restart', enabled: true } : t,
      ),
    };
  }

  if (scenario === 'elevation') {
    return {
      donors: baseDonors,
      noSource: false,
      targets: baseTargets.map((t) =>
        t.id === 'ungoogled-chromium'
          ? {
              ...t,
              status: 'off',
              enabled: false,
              exePath: 'C:\\Program Files\\Chromium\\Application\\chrome.exe',
              filePath: 'C:\\Program Files\\Chromium\\Application\\126.0.6478.231\\WidevineCdm',
            }
          : t,
      ),
    };
  }

  if (scenario === 'failed') {
    const code: CoreErrorCode = 'corrupt';
    return {
      donors: baseDonors,
      noSource: false,
      targets: baseTargets.map((t) =>
        t.id === 'ungoogled-chromium'
          ? {
              ...t,
              status: 'failed',
              enabled: true,
              errorCode: code,
              error: translateCoreError(code, lang),
            }
          : t,
      ),
    };
  }

  if (scenario === 'adopted') {
    return {
      donors: baseDonors,
      noSource: false,
      targets: baseTargets.map((t) =>
        t.id === 'helium' ? { ...t, adopted: true, status: 'ok', enabled: true } : t,
      ),
    };
  }

  return {
    donors: baseDonors,
    noSource: false,
    targets: baseTargets,
  };
}

export function createMockCore(scenario: MockScenario = readMockScenario()): CoreApi {
  let settings: CoreSettings = {
    watchInBackground: true,
    theme: 'system',
    lang: 'system',
  };

  let state = buildInitialState(scenario, settings.lang);
  let elevationPendingOnFirstEnable = scenario === 'elevation';
  const listeners = new Set<() => void>();

  const notify = (): void => {
    for (const cb of listeners) {
      cb();
    }
  };

  return {
    async load(): Promise<CoreLoadResult> {
      if (scenario === 'loading') {
        return new Promise<CoreLoadResult>(() => {});
      }
      if (scenario === 'loadfail') {
        throw new CoreActionError('load-failed', translateCoreError('load-failed', settings.lang));
      }
      return {
        targets: state.targets.map((t) => ({
          ...t,
          error: t.errorCode ? translateCoreError(t.errorCode, settings.lang) : t.error,
        })),
        donors: state.donors.map((d) => ({ ...d })),
        noSource: state.noSource,
        builtIn: scenario === 'default' ? ['Google Chrome', 'Microsoft Edge', 'Zen'] : [],
      };
    },

    async enable(id: string, opts?: { elevate?: boolean }): Promise<void> {
      await delay(550);

      const idx = state.targets.findIndex((t) => t.id === id);
      if (idx < 0) {
        throw new CoreActionError('not-found', translateCoreError('not-found', settings.lang));
      }

      if (state.noSource || state.donors.length === 0) {
        throw new CoreActionError('no-donor', translateCoreError('no-donor', settings.lang));
      }

      if (scenario === 'elevation' && elevationPendingOnFirstEnable && !opts?.elevate) {
        throw new CoreActionError(
          'needs-elevation',
          translateCoreError('needs-elevation', settings.lang),
        );
      }

      if (opts?.elevate) {
        elevationPendingOnFirstEnable = false;
      }

      const target = state.targets[idx];
      const nextStatus = scenario === 'needs-restart' ? 'needs-restart' : 'ok';
      const primaryDonor = state.donors[0];

      state.targets[idx] = {
        ...target,
        enabled: true,
        adopted: false,
        status: nextStatus,
        sourceName: primaryDonor?.name ?? target.sourceName,
        cdmVersion: primaryDonor?.cdmVersion ?? target.cdmVersion ?? '4.10.3112.0',
        errorCode: undefined,
        error: undefined,
      };
      notify();
    },

    async disable(id: string, opts?: { closeBrowser?: boolean }): Promise<void> {
      await delay(350);
      if (scenario === 'running' && !opts?.closeBrowser) {
        throw new CoreActionError('target-running', translateCoreError('target-running', settings.lang));
      }
      const idx = state.targets.findIndex((t) => t.id === id);
      if (idx < 0) return;

      const target = state.targets[idx];
      state.targets[idx] = {
        ...target,
        enabled: false,
        adopted: false,
        status: 'off',
        errorCode: undefined,
        error: undefined,
      };
      notify();
    },

    async check(id: string): Promise<{ ok: boolean; error?: string }> {
      await delay(450);
      const target = state.targets.find((t) => t.id === id);
      if (!target || target.status === 'failed' || target.status === 'off') {
        return {
          ok: false,
          error: target?.error ?? translateCoreError('corrupt', settings.lang),
        };
      }
      return { ok: true };
    },

    async restart(id: string): Promise<void> {
      await delay(550);
      const idx = state.targets.findIndex((t) => t.id === id);
      if (idx < 0) return;

      const target = state.targets[idx];
      state.targets[idx] = {
        ...target,
        status: 'ok',
        enabled: true,
        errorCode: undefined,
        error: undefined,
      };
      notify();
    },

    async addCustom(exePath: string): Promise<void> {
      await delay(300);
      const trimmed = exePath.trim();
      if (!trimmed) {
        throw new CoreActionError('not-found', translateCoreError('not-found', settings.lang));
      }

      const name = basenameFromExe(trimmed);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'browser';
      const id = `custom:${slug}-${state.targets.length + 1}`;
      const primaryDonor = state.donors[0];

      state = {
        ...state,
        targets: [
          ...state.targets,
          {
            id,
            name,
            exePath: trimmed,
            iconHint: id,
            enabled: false,
            adopted: false,
            status: 'off',
            sourceName: primaryDonor?.name,
            cdmVersion: primaryDonor?.cdmVersion,
            filePath: trimmed,
          },
        ],
      };
      notify();
    },

    async getSettings(): Promise<CoreSettings> {
      return { ...settings };
    },

    async setSettings(patch: Partial<CoreSettings>): Promise<void> {
      settings = { ...settings, ...patch };
      notify();
    },

    subscribe(cb: () => void): () => void {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}

let cachedScenario: MockScenario | null = null;
let cachedInstance: CoreApi | null = null;

export function getMockCore(): CoreApi {
  const scenario = readMockScenario();
  if (!cachedInstance || cachedScenario !== scenario) {
    cachedScenario = scenario;
    cachedInstance = createMockCore(scenario);
  }
  return cachedInstance;
}
