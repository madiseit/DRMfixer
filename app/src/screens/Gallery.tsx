import { useState } from 'react';
import { toast } from 'sonner';
import { BrowserGroup } from '@/components/BrowserGroup';
import { BrowserRow } from '@/components/BrowserRow';
import { EmptyState } from '@/components/EmptyState';
import { FooterBar } from '@/components/FooterBar';
import { LimitsDialog } from '@/components/LimitsDialog';
import { SettingsSheet } from '@/components/SettingsSheet';
import { SourceNote } from '@/components/SourceNote';
import type { TargetBrowserItem } from '@/components/types';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTheme, type ThemeMode } from '@/design/theme';
import { useT, type Lang } from '@/i18n/useT';
import { MOCK_SOURCE_NAME } from './mockData';

const ALL_ROW_STATES: TargetBrowserItem[] = [
  {
    id: 'helium',
    name: 'Helium',
    status: 'ok',
    enabled: true,
    adopted: false,
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    exePath: 'C:\\Users\\Dev\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'thorium',
    name: 'Thorium',
    status: 'needs-restart',
    enabled: true,
    adopted: false,
    exePath: '',
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Thorium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'ungoogled-chromium',
    name: 'Ungoogled Chromium',
    status: 'off',
    enabled: false,
    adopted: false,
    exePath: '',
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Chromium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'state-working',
    name: 'Supermium',
    status: 'working',
    enabled: true,
    adopted: false,
    exePath: '',
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Supermium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'state-fixing',
    name: 'Cromite',
    status: 'fixing',
    enabled: true,
    adopted: false,
    exePath: '',
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Cromite\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'state-broken',
    name: 'Chromium Snapshot',
    status: 'failed',
    enabled: true,
    adopted: false,
    exePath: '',
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Chromium\\Application\\WidevineCdm',
    errorCode: 'corrupt',
  },
];

export function Gallery() {
  const { t, lang, setLang } = useT();
  const { mode, setMode } = useTheme();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    thorium: true,
    'state-broken': true,
  });
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [watchInBackground, setWatchInBackground] = useState(true);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-6 py-5">
      <div className="space-y-3">
        <div>
          <h1 className="text-[24px] leading-tight font-bold tracking-[-0.4px] text-foreground">
            {t('gallery.title')}
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{t('gallery.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={mode} onValueChange={(v) => setMode(v as ThemeMode)}>
            <TabsList>
              <TabsTrigger value="system">{t('settings.themeSystem')}</TabsTrigger>
              <TabsTrigger value="light">{t('settings.themeLight')}</TabsTrigger>
              <TabsTrigger value="dark">{t('settings.themeDark')}</TabsTrigger>
            </TabsList>
          </Tabs>

          <Tabs value={lang} onValueChange={(v) => setLang(v as Lang)}>
            <TabsList>
              <TabsTrigger value="ru">RU</TabsTrigger>
              <TabsTrigger value="en">EN</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <section className="space-y-2">
        <div className="text-[13px] font-semibold text-foreground">
          {t('gallery.sections.rows')}
        </div>
        <BrowserGroup>
          {ALL_ROW_STATES.map((browser) => (
            <BrowserRow
              key={browser.id}
              browser={browser}
              expanded={Boolean(expandedIds[browser.id])}
              onToggleExpand={() => toggleExpand(browser.id)}
              onToggleSwitch={() => toast.info(browser.name)}
              onRestart={() => toast.info(t('toast.restarted', { browser: browser.name }))}
              onVerify={() => toast.success(t('toast.verified', { browser: browser.name }))}
              onRetry={() => toast.info(t('toast.retried', { browser: browser.name }))}
            />
          ))}
        </BrowserGroup>
      </section>

      <section className="space-y-2">
        <div className="text-[13px] font-semibold text-foreground">
          {t('gallery.sections.sourceAndFooter')}
        </div>
        <div className="overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-card/50 pt-1">
          <div className="px-3.5 pb-2">
            <SourceNote primarySourceName={MOCK_SOURCE_NAME} />
          </div>
          <div className="border-t border-[var(--hairline)]">
            <FooterBar
              onOpenLimits={() => setLimitsOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="text-[13px] font-semibold text-foreground">
          {t('gallery.sections.empty')}
        </div>
        <EmptyState variant="no-donors" onAction={() => toast.info(t('empty.noDonorsAction'))} />
        <EmptyState variant="no-targets" onAction={() => toast.info(t('toast.addedManual'))} />
      </section>

      <section className="space-y-2 pb-4">
        <div className="text-[13px] font-semibold text-foreground">
          {t('gallery.sections.overlays')}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setLimitsOpen(true)}>
            {t('gallery.openLimits')}
          </Button>
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            {t('gallery.openSettings')}
          </Button>
        </div>
      </section>

      <LimitsDialog open={limitsOpen} onOpenChange={setLimitsOpen} />

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        watchInBackground={watchInBackground}
        onToggleWatch={setWatchInBackground}
        onAddManual={() => toast.info(t('toast.addedManual'))}
        onUninstall={() => toast.info(t('toast.uninstall'))}
      />
    </div>
  );
}
