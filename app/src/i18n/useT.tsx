import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import type { Settings } from '@drmfix/core';
import en from './en.json';
import de from './de.json';
import es from './es.json';
import fr from './fr.json';
import it from './it.json';
import ja from './ja.json';
import pl from './pl.json';
import ptBR from './pt-BR.json';
import ru from './ru.json';
import tr from './tr.json';
import uk from './uk.json';
import zhCN from './zh-CN.json';

export const SUPPORTED_LANGS = [
  'en',
  'ru',
  'es',
  'pt-BR',
  'de',
  'fr',
  'it',
  'pl',
  'tr',
  'uk',
  'zh-CN',
  'ja',
] as const satisfies readonly Exclude<Settings['lang'], 'system'>[];

export type LanguagePreference = Settings['lang'];
export type Lang = Exclude<LanguagePreference, 'system'>;
type Dict = { [key: string]: unknown };

export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: Lang; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'ru', label: 'Русский' },
  { value: 'es', label: 'Español' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'it', label: 'Italiano' },
  { value: 'pl', label: 'Polski' },
  { value: 'tr', label: 'Türkçe' },
  { value: 'uk', label: 'Українська' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'ja', label: '日本語' },
];

const STORAGE_KEY = 'drmfixer.language';

export const TRANSLATIONS: Record<Lang, Dict> = {
  en,
  ru,
  es,
  'pt-BR': ptBR,
  de,
  fr,
  it,
  pl,
  tr,
  uk,
  'zh-CN': zhCN,
  ja,
};

export function isLang(value: string): value is Lang {
  return (SUPPORTED_LANGS as readonly string[]).includes(value);
}

export function isLanguagePreference(value: string): value is LanguagePreference {
  return value === 'system' || isLang(value);
}

export function resolveLocale(locale: string | null | undefined): Lang {
  if (!locale) return 'en';
  const normalized = locale.trim().replace(/_/g, '-');
  if (!normalized) return 'en';
  if (/^zh(?:-|$)/i.test(normalized)) return 'zh-CN';

  const exact = SUPPORTED_LANGS.find((code) => code.toLowerCase() === normalized.toLowerCase());
  if (exact) return exact;

  const base = normalized.split('-')[0].toLowerCase();
  return SUPPORTED_LANGS.find((code) => code.toLowerCase() === base) ?? 'en';
}

function getNavigatorLocale(): string {
  return typeof navigator === 'undefined' ? 'en' : navigator.language;
}

export function resolveLanguagePreference(
  preference: LanguagePreference,
  systemLocale = getNavigatorLocale(),
): Lang {
  return preference === 'system' ? resolveLocale(systemLocale) : preference;
}

export function getSavedLanguagePreference(): LanguagePreference | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && isLanguagePreference(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function hasDevLanguageQuery(): boolean {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return false;
  const query = new URLSearchParams(window.location.search).get('lang');
  return query !== null && isLang(query);
}

function getInitialPreference(defaultLang: LanguagePreference): LanguagePreference {
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    const query = new URLSearchParams(window.location.search).get('lang');
    if (query && isLang(query)) return query;
  }
  return getSavedLanguagePreference() ?? defaultLang;
}

function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export function translateLocale(lang: Lang, key: string): string | undefined {
  const value = getByPath(TRANSLATIONS[lang], key) ?? getByPath(en, key);
  return typeof value === 'string' ? value : undefined;
}

function interpolate(value: string, params?: Record<string, string | number>): string {
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

export type TranslateFn = (key: string, params?: Record<string, string | number>) => string;
export type PluralTranslateFn = (
  key: string,
  count: number,
  params?: Record<string, string | number>,
) => string;
export type RelativeTimeFn = (value: number, unit: Intl.RelativeTimeFormatUnit) => string;

interface I18nContextValue {
  lang: Lang;
  languagePreference: LanguagePreference;
  setLang: (lang: LanguagePreference) => void;
  t: TranslateFn;
  plural: PluralTranslateFn;
  relativeTime: RelativeTimeFn;
}

const I18nContext = createContext<I18nContextValue | null>(null);

async function getSystemLocale(): Promise<string> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    try {
      const { locale } = await import('@tauri-apps/plugin-os');
      return (await locale()) ?? getNavigatorLocale();
    } catch {
      return getNavigatorLocale();
    }
  }
  return getNavigatorLocale();
}

export function formatRelativeTime(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  lang: Lang,
): string {
  return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(value, unit);
}

export function I18nProvider({
  children,
  defaultLang = 'system',
}: {
  children: React.ReactNode;
  defaultLang?: LanguagePreference;
}) {
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>(() =>
    getInitialPreference(defaultLang),
  );
  const [lang, setLangState] = useState<Lang>(() =>
    resolveLanguagePreference(languagePreference, getNavigatorLocale()),
  );

  const setLang = useCallback((preference: LanguagePreference) => {
    setLanguagePreference(preference);
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // The in-memory preference still applies when storage is unavailable.
    }
    if (preference !== 'system') {
      setLangState(preference);
    } else {
      setLangState(resolveLocale(getNavigatorLocale()));
    }
  }, []);

  useEffect(() => {
    if (languagePreference !== 'system') return;
    let active = true;
    void getSystemLocale().then((systemLocale) => {
      if (active) setLangState(resolveLocale(systemLocale));
    });
    return () => {
      active = false;
    };
  }, [languagePreference]);

  useLayoutEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback<TranslateFn>(
    (key, params) => interpolate(translateLocale(lang, key) ?? key, params),
    [lang],
  );

  const plural = useCallback<PluralTranslateFn>(
    (key, count, params) => {
      const category = new Intl.PluralRules(lang).select(count);
      const message =
        translateLocale(lang, `${key}.${category}`) ?? translateLocale(lang, `${key}.other`) ?? key;
      return interpolate(message, { ...params, count });
    },
    [lang],
  );

  const relativeTime = useCallback<RelativeTimeFn>(
    (value, unit) => formatRelativeTime(value, unit, lang),
    [lang],
  );

  return (
    <I18nContext.Provider
      value={{ lang, languagePreference, setLang, t, plural, relativeTime }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useT(): I18nContextValue {
  const context = useContext(I18nContext);
  if (context) return context;

  const t: TranslateFn = (key, params) => interpolate(translateLocale('ru', key) ?? key, params);
  const plural: PluralTranslateFn = (key, count, params) => {
    const category = new Intl.PluralRules('ru').select(count);
    const message =
      translateLocale('ru', `${key}.${category}`) ?? translateLocale('ru', `${key}.other`) ?? key;
    return interpolate(message, { ...params, count });
  };
  return {
    lang: 'ru',
    languagePreference: 'ru',
    setLang: () => {},
    t,
    plural,
    relativeTime: (value, unit) => formatRelativeTime(value, unit, 'ru'),
  };
}
