import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getQueryTheme(): ThemeMode | null {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('theme');
  if (param === 'light' || param === 'dark') return param;
  return null;
}

function applyThemeClass(mode: ThemeMode, systemTheme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  if (mode === 'light') {
    root.classList.add('light');
  } else if (mode === 'dark') {
    root.classList.add('dark');
  } else if (systemTheme === 'dark') {
    // In system mode, also toggle .dark for Tailwind dark: variant compatibility
    root.classList.add('dark');
  }
}

export function ThemeProvider({
  children,
  defaultMode = 'system',
}: {
  children: React.ReactNode;
  defaultMode?: ThemeMode;
}) {
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const initial = getQueryTheme() ?? defaultMode;
    applyThemeClass(initial, getSystemTheme());
    return initial;
  });

  const setMode = (next: ThemeMode) => {
    applyThemeClass(next, systemTheme);
    setModeState(next);
  };

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolved: 'light' | 'dark' = mode === 'system' ? systemTheme : mode;

  useLayoutEffect(() => {
    applyThemeClass(mode, systemTheme);
  }, [mode, systemTheme]);

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: 'system',
      resolved: getSystemTheme(),
      setMode: () => {},
    };
  }
  return ctx;
}
