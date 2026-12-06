import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { TitleBar } from '@/components/TitleBar';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/design/theme';
import { I18nProvider, useT } from '@/i18n/useT';
import { Gallery } from '@/screens/Gallery';
import { Home } from '@/screens/Home';

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

type Route = 'home' | 'gallery';

function readHashRoute(): Route {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return 'home';
  return window.location.hash.startsWith('#/gallery') ? 'gallery' : 'home';
}

function AppShell() {
  const { t } = useT();
  const [route, setRoute] = useState<Route>(readHashRoute);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navLink = import.meta.env.DEV ? (
    <a
      href={route === 'gallery' ? '#/' : '#/gallery'}
      tabIndex={-1}
      className="mr-1 rounded-[6px] px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {route === 'gallery' ? t('app.home') : t('app.gallery')}
    </a>
  ) : undefined;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground select-none">
      <TitleBar rightSlot={navLink} />
      <main
        className={
          route === 'gallery'
            ? 'flex-1 overflow-y-auto'
            : 'flex min-h-0 flex-1 flex-col overflow-hidden'
        }
      >
        {route === 'gallery' ? <Gallery /> : <Home />}
      </main>
      <Toaster position="bottom-center" />
    </div>
  );
}

export function App() {
  useEffect(() => {
    const preventFileNavigation = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);

    let removeContextMenu: (() => void) | undefined;
    if (import.meta.env.PROD) {
      const onContextMenu = (e: MouseEvent) => {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
      };
      window.addEventListener('contextmenu', onContextMenu);
      removeContextMenu = () => window.removeEventListener('contextmenu', onContextMenu);
    }

    return () => {
      window.removeEventListener('dragover', preventFileNavigation);
      window.removeEventListener('drop', preventFileNavigation);
      removeContextMenu?.();
    };
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    const win = getCurrentWindow();
    void win.setMaximizable(false).catch(() => {});
    const frame = requestAnimationFrame(() => {
      void win.show();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <ThemeProvider defaultMode="system">
      <I18nProvider defaultLang="system">
        <TooltipProvider delayDuration={250}>
          <AppShell />
        </TooltipProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
