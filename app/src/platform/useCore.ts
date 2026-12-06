import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTheme } from '@/design/theme';
import { getSavedLanguagePreference, hasDevLanguageQuery, useT } from '@/i18n/useT';
import {
  CoreActionError,
  isBrowserInUseError,
  isNeedsElevationError,
  mapRawErrorCode,
  shouldUseMocks,
  translateCoreError,
  type CoreApi,
  type CoreErrorCode,
  type CoreSettings,
  type DonorView,
  type TargetView,
} from './coreApi';
import { getMockCore, readMockScenario } from './mockCore';
import { getRealCore } from './realCore';

interface PromptTarget {
  id: string;
  name: string;
}

export interface LoadErrorState {
  code: CoreErrorCode;
  detail?: string;
}

export interface CheckResultState {
  ok: boolean;
}

export interface UseCoreResult {
  loading: boolean;
  slowLoading: boolean;
  loadError: LoadErrorState | null;
  targets: TargetView[];
  donors: DonorView[];
  noSource: boolean;
  builtIn: string[];
  settings: CoreSettings;
  checkingIds: ReadonlySet<string>;
  checkResults: Record<string, CheckResultState>;
  elevationTarget: PromptTarget | null;
  adoptedConfirmTarget: PromptTarget | null;
  closeBrowserTarget: PromptTarget | null;
  dismissCloseBrowser: () => void;
  confirmCloseBrowser: () => Promise<void>;
  dismissElevation: () => void;
  confirmElevation: () => Promise<void>;
  dismissAdoptedConfirm: () => void;
  confirmRemoveAdopted: () => Promise<void>;
  toggle: (id: string, checked: boolean) => Promise<void>;
  enable: (id: string, opts?: { elevate?: boolean }) => Promise<void>;
  disable: (id: string, opts?: { closeBrowser?: boolean }) => Promise<void>;
  check: (id: string) => Promise<void>;
  restart: (id: string) => Promise<void>;
  addCustom: (exePath: string) => Promise<boolean>;
  updateSettings: (patch: Partial<CoreSettings>) => Promise<void>;
  refresh: () => Promise<void>;
}

const DEFAULT_SETTINGS: CoreSettings = {
  watchInBackground: true,
  theme: 'system',
  lang: 'system',
};

function applyBusyOverlay(
  targets: TargetView[],
  busy: Record<string, 'working' | 'fixing'>,
): TargetView[] {
  const keys = Object.keys(busy);
  if (keys.length === 0) return targets;
  return targets.map((item) => {
    const busyState = busy[item.id];
    if (!busyState) return item;
    return {
      ...item,
      enabled: true,
      status: busyState,
      errorCode: undefined,
      error: undefined,
    };
  });
}

function hasThemeQueryParam(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('theme');
  return param === 'light' || param === 'dark';
}

export function useCore(): UseCoreResult {
  const { t, lang, setLang } = useT();
  const { setMode } = useTheme();

  const [api, setApi] = useState<CoreApi | null>(() => (shouldUseMocks() ? getMockCore() : null));
  const [rawTargets, setRawTargets] = useState<TargetView[]>([]);
  const [donors, setDonors] = useState<DonorView[]>([]);
  const [noSource, setNoSource] = useState(false);
  const [builtIn, setBuiltIn] = useState<string[]>([]);
  const [settings, setSettings] = useState<CoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [slowLoading, setSlowLoading] = useState(false);
  const [loadError, setLoadError] = useState<LoadErrorState | null>(null);
  const [busyById, setBusyById] = useState<Record<string, 'working' | 'fixing'>>({});
  const [checkingIds, setCheckingIds] = useState<Set<string>>(() => new Set());
  const [checkResults, setCheckResults] = useState<Record<string, CheckResultState>>({});
  const [elevationTarget, setElevationTarget] = useState<PromptTarget | null>(null);
  const [adoptedConfirmTarget, setAdoptedConfirmTarget] = useState<PromptTarget | null>(null);
  const [closeBrowserTarget, setCloseBrowserTarget] = useState<PromptTarget | null>(null);

  const busyRef = useRef<Record<string, 'working' | 'fixing'>>({});
  const checkingRef = useRef<Set<string>>(new Set());
  const targetsRef = useRef<TargetView[]>([]);
  const langRef = useRef(lang);
  langRef.current = lang;
  const mountedRef = useRef(true);
  const initialDevPromptShownRef = useRef(false);
  const initialSettingsSyncedRef = useRef(false);

  targetsRef.current = rawTargets;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Use singleton realCore + tauriDeps in Tauri (dev & prod), and mockCore only in dev:ui or ?mock=1 / VITE_MOCK
  useEffect(() => {
    if (api) return;
    let cancelled = false;
    void getRealCore()
      .then((real) => {
        if (cancelled) return;
        if (real) {
          setApi(real);
          return;
        }
        if (import.meta.env.DEV) {
          setApi(getMockCore());
        } else {
          setLoadError({ code: 'load-failed' });
          setLoading(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError({
          code: 'load-failed',
          detail: err instanceof Error ? err.message : undefined,
        });
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    if (!loading) {
      setSlowLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      if (mountedRef.current) {
        setSlowLoading(true);
      }
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const refresh = useCallback(async () => {
    if (!api) return;
    setLoadError(null);
    if (targetsRef.current.length === 0) {
      setLoading(true);
    }
    try {
      const [loaded, loadedSettings] = await Promise.all([api.load(), api.getSettings()]);
      if (!mountedRef.current) return;

      setLoadError(null);
      setRawTargets(loaded.targets);
      setDonors(loaded.donors);
      setNoSource(loaded.noSource);
      setBuiltIn(loaded.builtIn ?? []);
      setSettings(loadedSettings);

      if (!initialSettingsSyncedRef.current) {
        initialSettingsSyncedRef.current = true;
        if (!hasThemeQueryParam()) {
          setMode(loadedSettings.theme);
        }
        if (!hasDevLanguageQuery() && !getSavedLanguagePreference()) {
          setLang(loadedSettings.lang === 'ru' ? 'system' : loadedSettings.lang);
        }
      }

      if (
        !initialDevPromptShownRef.current &&
        import.meta.env.DEV &&
        readMockScenario() === 'elevation'
      ) {
        initialDevPromptShownRef.current = true;
        const elevCandidate = loaded.targets.find((item) => !item.enabled) ?? loaded.targets[0];
        if (elevCandidate) {
          setElevationTarget({ id: elevCandidate.id, name: elevCandidate.name });
        }
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const code = err instanceof CoreActionError ? err.code : 'load-failed';
      const detail = err instanceof Error ? err.message : undefined;
      if (targetsRef.current.length === 0) {
        setLoadError({ code, detail });
      } else {
        toast.error(translateCoreError(code, langRef.current));
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [api, setLang, setMode]);

  useEffect(() => {
    if (!api) return;
    void refresh();
    const unsubscribe = api.subscribe(() => {
      void refresh();
    });
    return unsubscribe;
  }, [api, refresh]);

  const setTargetBusy = useCallback((id: string, state: 'working' | 'fixing' | null) => {
    const next = { ...busyRef.current };
    if (state) {
      next[id] = state;
    } else {
      delete next[id];
    }
    busyRef.current = next;
    if (mountedRef.current) {
      setBusyById(next);
    }
  }, []);

  const enable = useCallback(
    async (id: string, opts?: { elevate?: boolean }) => {
      if (!api || busyRef.current[id]) return;
      const snapshot = targetsRef.current;
      const target = snapshot.find((item) => item.id === id);

      setTargetBusy(id, 'working');

      try {
        await api.enable(id, opts);
        await refresh();
      } catch (err) {
        if (!mountedRef.current) return;
        setRawTargets(snapshot);

        if (isNeedsElevationError(err) && target && !opts?.elevate) {
          setElevationTarget({ id: target.id, name: target.name });
          return;
        }

        const code = err instanceof CoreActionError ? err.code : mapRawErrorCode(err);
        toast.error(t(`error.${code}`));
      } finally {
        setTargetBusy(id, null);
      }
    },
    [api, refresh, setTargetBusy, t],
  );

  const disable = useCallback(
    async (id: string, opts?: { closeBrowser?: boolean }) => {
      if (!api || busyRef.current[id]) return;
      const snapshot = targetsRef.current;
      const target = snapshot.find((item) => item.id === id);

      setTargetBusy(id, 'working');

      try {
        await api.disable(id, opts);
        await refresh();
      } catch (err) {
        if (!mountedRef.current) return;
        setRawTargets(snapshot);

        // Браузер запущен и держит файлы: предлагаем закрыть его, а не показываем ошибку.
        if (isBrowserInUseError(err) && target && !opts?.closeBrowser) {
          setCloseBrowserTarget({ id: target.id, name: target.name });
          return;
        }

        const code = err instanceof CoreActionError ? err.code : mapRawErrorCode(err);
        toast.error(t(`error.${code}`));
      } finally {
        setTargetBusy(id, null);
      }
    },
    [api, refresh, setTargetBusy, t],
  );

  const toggle = useCallback(
    async (id: string, checked: boolean) => {
      if (busyRef.current[id]) return;
      const target = targetsRef.current.find((item) => item.id === id);
      if (!target) return;

      if (checked) {
        await enable(id);
        return;
      }

      if (target.adopted) {
        setAdoptedConfirmTarget({ id: target.id, name: target.name });
        return;
      }

      await disable(id);
    },
    [disable, enable],
  );

  const restart = useCallback(
    async (id: string) => {
      if (!api || busyRef.current[id]) return;
      const target = targetsRef.current.find((item) => item.id === id);
      const snapshot = targetsRef.current;

      setTargetBusy(id, 'working');
      try {
        await api.restart(id);
        await refresh();
        if (mountedRef.current && target) {
          toast.info(t('toast.restarted', { browser: target.name }));
        }
      } catch (err) {
        if (!mountedRef.current) return;
        setRawTargets(snapshot);
        const code = err instanceof CoreActionError ? err.code : mapRawErrorCode(err);
        toast.error(t(`error.${code}`));
      } finally {
        setTargetBusy(id, null);
      }
    },
    [api, refresh, setTargetBusy, t],
  );

  const check = useCallback(
    async (id: string) => {
      if (!api || busyRef.current[id] || checkingRef.current.has(id)) return;
      const nextChecking = new Set(checkingRef.current);
      nextChecking.add(id);
      checkingRef.current = nextChecking;
      setCheckingIds(nextChecking);
      setCheckResults((prev) => {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });

      const okText =
        langRef.current === 'en' ? 'Protected video is working' : 'Защищённое видео работает';
      const errText =
        langRef.current === 'en'
          ? 'Could not verify, restart the browser and try again'
          : 'Не удалось проверить, перезапустите браузер и повторите';

      try {
        const res = await api.check(id);
        if (!mountedRef.current) return;
        if (res.ok) {
          setCheckResults((prev) => ({ ...prev, [id]: { ok: true } }));
          toast.success(okText);
        } else if (res.error === 'not-implemented') {
          toast.info(t('toast.checkUnavailable'));
        } else {
          setCheckResults((prev) => ({ ...prev, [id]: { ok: false } }));
          toast.error(errText);
        }
      } catch {
        if (mountedRef.current) {
          setCheckResults((prev) => ({ ...prev, [id]: { ok: false } }));
          toast.error(errText);
        }
      } finally {
        const doneChecking = new Set(checkingRef.current);
        doneChecking.delete(id);
        checkingRef.current = doneChecking;
        if (mountedRef.current) {
          setCheckingIds(doneChecking);
        }
      }
    },
    [api, t],
  );

  const addCustom = useCallback(
    async (exePath: string): Promise<boolean> => {
      if (!api) return false;
      try {
        await api.addCustom(exePath);
        await refresh();
        if (mountedRef.current) {
          toast.success(t('toast.addedCustom'));
        }
        return true;
      } catch (err) {
        if (mountedRef.current) {
          const code = err instanceof CoreActionError ? err.code : mapRawErrorCode(err);
          toast.error(code === 'unknown' ? t('toast.addCustomFailed') : t(`error.${code}`));
        }
        return false;
      }
    },
    [api, refresh, t],
  );

  const updateSettings = useCallback(
    async (patch: Partial<CoreSettings>) => {
      if (!api) return;
      const prev = settings;
      const next: CoreSettings = { ...settings, ...patch };
      setSettings(next);
      if (patch.theme !== undefined) setMode(patch.theme);
      if (patch.lang !== undefined) setLang(patch.lang);

      try {
        await api.setSettings(patch);
      } catch (err) {
        if (!mountedRef.current) return;
        setSettings(prev);
        if (patch.theme !== undefined) setMode(prev.theme);
        if (patch.lang !== undefined) setLang(prev.lang);
        const code = err instanceof CoreActionError ? err.code : mapRawErrorCode(err);
        toast.error(t(`error.${code}`));
      }
    },
    [api, setLang, setMode, settings, t],
  );

  const dismissElevation = useCallback(() => {
    setElevationTarget(null);
  }, []);

  const confirmElevation = useCallback(async () => {
    const target = elevationTarget;
    setElevationTarget(null);
    if (target) {
      await enable(target.id, { elevate: true });
    }
  }, [elevationTarget, enable]);

  const dismissCloseBrowser = useCallback(() => {
    setCloseBrowserTarget(null);
  }, []);

  const confirmCloseBrowser = useCallback(async () => {
    const target = closeBrowserTarget;
    setCloseBrowserTarget(null);
    if (target) {
      await disable(target.id, { closeBrowser: true });
    }
  }, [closeBrowserTarget, disable]);

  const dismissAdoptedConfirm = useCallback(() => {
    setAdoptedConfirmTarget(null);
  }, []);

  const confirmRemoveAdopted = useCallback(async () => {
    const target = adoptedConfirmTarget;
    setAdoptedConfirmTarget(null);
    if (target) {
      await disable(target.id);
    }
  }, [adoptedConfirmTarget, disable]);

  const targets = useMemo(() => applyBusyOverlay(rawTargets, busyById), [rawTargets, busyById]);

  return {
    loading,
    slowLoading,
    loadError,
    targets,
    donors,
    noSource,
    builtIn,
    settings,
    checkingIds,
    checkResults,
    elevationTarget,
    adoptedConfirmTarget,
    closeBrowserTarget,
    dismissCloseBrowser,
    confirmCloseBrowser,
    dismissElevation,
    confirmElevation,
    dismissAdoptedConfirm,
    confirmRemoveAdopted,
    toggle,
    enable,
    disable,
    check,
    restart,
    addCustom,
    updateSettings,
    refresh,
  };
}
