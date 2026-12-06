import { FolderPlus } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTheme, type ThemeMode } from '@/design/theme';
import {
  isLanguagePreference,
  LANGUAGE_OPTIONS,
  useT,
  type LanguagePreference,
} from '@/i18n/useT';

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  watchInBackground: boolean;
  onToggleWatch: (checked: boolean) => void;
  onThemeChange?: (theme: ThemeMode) => void;
  onLangChange?: (lang: LanguagePreference) => void;
  onAddManual: () => void;
  onUninstall: () => void;
}

export function SettingsSheet({
  open,
  onOpenChange,
  onCloseAutoFocus,
  watchInBackground,
  onToggleWatch,
  onThemeChange,
  onLangChange,
  onAddManual,
  onUninstall,
}: SettingsSheetProps) {
  const { t, languagePreference, setLang } = useT();
  const { mode, setMode } = useTheme();

  const handleTheme = (value: string) => {
    const next = value as ThemeMode;
    if (onThemeChange) {
      onThemeChange(next);
    } else {
      setMode(next);
    }
  };

  const handleLang = (value: string) => {
    if (!isLanguagePreference(value)) return;
    const next = value;
    if (onLangChange) {
      onLangChange(next);
    } else {
      setLang(next);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        onCloseAutoFocus={onCloseAutoFocus}
        className="mx-auto max-h-[94vh] max-w-[480px] overflow-y-auto border-[var(--hairline)] bg-background px-5 pt-3.5 pb-2.5"
      >
        <SheetHeader className="p-0 pb-2 text-left">
          <SheetTitle className="text-[17px] font-semibold">{t('settings.title')}</SheetTitle>
          <SheetDescription className="sr-only">{t('settings.title')}</SheetDescription>
        </SheetHeader>

        <div className="space-y-2">
          {/* Background watch & manual browser */}
          <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-card">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-foreground">
                  {t('settings.watchBg')}
                </div>
                <div className="text-[11px] text-muted-foreground">{t('settings.watchBgHint')}</div>
              </div>
              <Switch
                checked={watchInBackground}
                onCheckedChange={onToggleWatch}
                aria-label={t('settings.watchBg')}
              />
            </div>

            <button
              type="button"
              onClick={onAddManual}
              className="flex min-h-9 w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] font-medium text-link transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <Icon icon={FolderPlus} size={16} className="shrink-0" />
              <span>{t('settings.addManual')}</span>
            </button>
          </div>

          {/* Theme & Language */}
          <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-card">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <span className="text-[13px] font-medium text-foreground">{t('settings.theme')}</span>
              <Tabs value={mode} onValueChange={handleTheme}>
                <TabsList className="h-7">
                  <TabsTrigger value="system" className="px-2 text-[11px]">
                    {t('settings.themeSystem')}
                  </TabsTrigger>
                  <TabsTrigger value="light" className="px-2 text-[11px]">
                    {t('settings.themeLight')}
                  </TabsTrigger>
                  <TabsTrigger value="dark" className="px-2 text-[11px]">
                    {t('settings.themeDark')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2">
              <span className="text-[13px] font-medium text-foreground">
                {t('settings.language')}
              </span>
              <Select value={languagePreference} onValueChange={handleLang}>
                <SelectTrigger aria-label={t('settings.language')} className="w-[178px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="system">{t('settings.languageSystem')}</SelectItem>
                  {LANGUAGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* About */}
          <div className="rounded-[14px] border border-[var(--hairline)] bg-card px-3.5 py-2">
            <div className="text-[13px] font-semibold text-foreground">{t('about.title')}</div>
            <div className="mt-0.5 text-[13px] font-medium text-foreground">
              {t('about.version', { version: __APP_VERSION__ })}
            </div>
            <div className="text-[12px] text-foreground/85">{t('about.tagline')}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">{t('about.author')}</div>
            <p className="mt-1 text-[11px] leading-[1.35] text-muted-foreground">
              {t('about.legal')}
            </p>
          </div>

          {/* Quiet destructive link */}
          <div className="text-center">
            <button
              type="button"
              onClick={onUninstall}
              className="inline-flex min-h-8 items-center rounded-[6px] px-2 text-[12px] font-medium text-[var(--status-err-text)] transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('settings.uninstall')}
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
