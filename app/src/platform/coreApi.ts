import { NeedsElevationError, type Settings } from '@drmfix/core';
import { resolveLanguagePreference, translateLocale, type LanguagePreference } from '@/i18n/useT';

export type TargetStatus = 'ok' | 'needs-restart' | 'off' | 'working' | 'fixing' | 'failed';

export type CoreErrorCode =
  | 'needs-elevation'
  | 'no-donor'
  | 'target-running'
  | 'corrupt'
  | 'missing'
  | 'target-gone'
  | 'donor-gone'
  | 'rollback'
  | 'not-found'
  | 'not-implemented'
  | 'load-failed'
  | 'unknown';

export interface TargetView {
  id: string;
  name: string;
  exePath: string;
  iconHint?: string;
  enabled: boolean;
  adopted: boolean;
  /** Браузер сам скачал защищённое видео; переключатель подставит проверенный модуль. */
  nativeDrm?: boolean;
  status: TargetStatus;
  sourceName?: string;
  cdmVersion?: string;
  filePath?: string;
  errorCode?: CoreErrorCode;
  error?: string;
}

export interface DonorView {
  id: string;
  name: string;
  cdmVersion: string;
}

export interface CoreLoadResult {
  targets: TargetView[];
  donors: DonorView[];
  noSource: boolean;
  /** Установленные браузеры, у которых защищённое видео есть из коробки (Chrome, Edge, Firefox и др.). */
  builtIn?: string[];
}

export interface CoreSettings {
  watchInBackground: boolean;
  theme: Settings['theme'];
  lang: LanguagePreference;
}

export interface CoreApi {
  load(): Promise<CoreLoadResult>;
  enable(id: string, opts?: { elevate?: boolean }): Promise<void>;
  disable(id: string, opts?: { closeBrowser?: boolean }): Promise<void>;
  check(id: string): Promise<{ ok: boolean; error?: string }>;
  restart(id: string): Promise<void>;
  addCustom(exePath: string): Promise<void>;
  getSettings(): Promise<CoreSettings>;
  setSettings(patch: Partial<CoreSettings>): Promise<void>;
  subscribe(cb: () => void): () => void;
}

export class CoreActionError extends Error {
  readonly code: CoreErrorCode;

  constructor(code: CoreErrorCode, message?: string, options?: ErrorOptions) {
    super(message ?? translateCoreError(code, 'ru'), options);
    this.name = 'CoreActionError';
    this.code = code;
  }
}

export function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function shouldUseMocks(): boolean {
  if (!isTauriEnv()) return true;
  if (import.meta.env.DEV) {
    const envFlag = String(import.meta.env.VITE_MOCK ?? '').toLowerCase();
    if (envFlag === '1' || envFlag === 'true') return true;
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mock')) {
      return true;
    }
  }
  return false;
}

export function isNeedsElevationError(error: unknown): boolean {
  if (error instanceof NeedsElevationError) return true;
  if (error instanceof CoreActionError && error.code === 'needs-elevation') return true;
  if (error && typeof error === 'object') {
    const record = error as { name?: unknown; code?: unknown };
    if (record.name === 'NeedsElevationError' || record.code === 'needs-elevation') {
      return true;
    }
  }
  return false;
}

export function isBrowserInUseError(error: unknown): boolean {
  if (error instanceof CoreActionError && error.code === 'target-running') return true;
  if (error && typeof error === 'object') {
    return (error as { name?: unknown }).name === 'BrowserInUseError';
  }
  return false;
}

export function translateCoreError(code: CoreErrorCode, lang: LanguagePreference = 'ru'): string {
  const effective = resolveLanguagePreference(lang);
  return (
    translateLocale(effective, `error.${code}`) ??
    translateLocale(effective, 'error.unknown') ??
    code
  );
}

export function mapRawErrorCode(error: unknown): CoreErrorCode {
  if (isNeedsElevationError(error)) return 'needs-elevation';
  if (error instanceof CoreActionError) return error.code;
  if (isBrowserInUseError(error)) return 'target-running';

  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  if (msg.includes('no valid cdm') || msg.includes('no-donor') || msg.includes('donor')) {
    return 'no-donor';
  }
  if (msg.includes('running') || msg.includes('deferred')) {
    return 'target-running';
  }
  if (msg.includes('rolled back') || msg.includes('verification failed')) {
    return 'rollback';
  }
  if (msg.includes('corrupt') || msg.includes('hash mismatch') || msg.includes('invalid')) {
    return 'corrupt';
  }
  if (msg.includes('not found')) {
    return 'not-found';
  }
  if (msg.includes('not implemented')) {
    return 'not-implemented';
  }
  return 'unknown';
}
