import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { open as openFileDialog } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import { open as openShell } from '@tauri-apps/plugin-shell';
import { toast } from 'sonner';
import { BrowserGroup } from '@/components/BrowserGroup';
import { BrowserRow } from '@/components/BrowserRow';
import { EmptyState } from '@/components/EmptyState';
import { FooterBar } from '@/components/FooterBar';
import { LimitsDialog } from '@/components/LimitsDialog';
import { SettingsSheet } from '@/components/SettingsSheet';
import { SourceNote } from '@/components/SourceNote';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/i18n/useT';
import { isTauriEnv } from '@/platform/coreApi';
import { useCore } from '@/platform/useCore';

const CHROME_DOWNLOAD_URL = 'https://www.google.com/chrome/';

function readDevParam(name: string): string | null {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return null;
  return new URLSearchParams(window.location.search).get(name);
}

export function Home() {
  const { t } = useT();
  const core = useCore();

  const [expandedId, setExpandedId] = useState<string | null>(() => readDevParam('expand'));
  const openParam = readDevParam('open');
  const [limitsOpen, setLimitsOpen] = useState<boolean>(
    () => openParam === 'help' || openParam === 'limits',
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(
    () => openParam === 'about' || openParam === 'settings',
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: false, bottom: false });

  const rememberFocusedTrigger = useCallback(() => {
    const active = document.activeElement;
    returnFocusRef.current = active instanceof HTMLElement ? active : null;
  }, []);

  const restoreTriggerFocus = useCallback((event: Event) => {
    const target = returnFocusRef.current;
    if (!target) return;
    event.preventDefault();
    returnFocusRef.current = null;
    window.requestAnimationFrame(() => {
      target.focus();
    });
  }, []);

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollEdges((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    const inner = contentRef.current;
    if (!el) return;

    updateScrollEdges();
    const ro = new ResizeObserver(updateScrollEdges);
    ro.observe(el);
    if (inner) ro.observe(inner);

    const frame = window.requestAnimationFrame(updateScrollEdges);
    const springTimer = window.setTimeout(updateScrollEdges, 280);

    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(springTimer);
    };
  }, [core.targets, core.noSource, core.loading, expandedId, updateScrollEdges]);

  const scrollMaskStyle = useMemo(() => {
    const { top, bottom } = scrollEdges;
    let mask: string | undefined;
    if (top && bottom) {
      mask =
        'linear-gradient(to bottom, transparent 0px, black 16px, black calc(100% - 16px), transparent 100%)';
    } else if (!top && bottom) {
      mask = 'linear-gradient(to bottom, black 0px, black calc(100% - 16px), transparent 100%)';
    } else if (top && !bottom) {
      mask = 'linear-gradient(to bottom, transparent 0px, black 16px, black 100%)';
    }
    if (!mask) return undefined;
    return { maskImage: mask, WebkitMaskImage: mask };
  }, [scrollEdges]);

  const handleOpenChromePage = useCallback(async () => {
    if (isTauriEnv()) {
      try {
        await openUrl(CHROME_DOWNLOAD_URL);
        return;
      } catch {
        try {
          await openShell(CHROME_DOWNLOAD_URL);
          return;
        } catch {
          // fallback below
        }
      }
    }
    window.open(CHROME_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
  }, []);

  const handleAddManual = useCallback(async () => {
    if (isTauriEnv()) {
      try {
        const picked = await openFileDialog({
          title: t('settings.addManual'),
          multiple: false,
          directory: false,
          filters: [{ name: t('settings.exeFilterName'), extensions: ['exe'] }],
        });
        if (typeof picked === 'string' && picked.trim()) {
          await core.addCustom(picked);
        }
      } catch {
        toast.error(t('toast.addCustomFailed'));
      }
      return;
    }

    const entered = window.prompt(
      t('settings.addManualPrompt'),
      'C:\\Program Files\\CustomBrowser\\Application\\browser.exe',
    );
    if (entered && entered.trim()) {
      await core.addCustom(entered.trim());
    }
  }, [core, t]);

  const emptyVariant = core.loadError
    ? ('load-failed' as const)
    : core.noSource
      ? ('no-donors' as const)
      : !core.loading && core.targets.length === 0
        ? ('no-targets' as const)
        : null;

  const primaryDonorName = core.donors[0]?.name;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-7 pt-2 pb-5">
        <h1 className="text-[24px] leading-tight font-bold tracking-[-0.4px] text-foreground">
          {t('home.title')}
        </h1>
        <p className="mt-1.5 text-[13px] leading-[1.45] text-muted-foreground">{t('home.lead')}</p>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollEdges}
        style={scrollMaskStyle}
        className="min-h-0 flex-1 overflow-y-auto px-7"
      >
        <div ref={contentRef} className="pb-2">
          {core.loading ? (
            <div aria-busy="true" aria-label={t('home.loadingLabel')}>
              <BrowserGroup>
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="flex min-h-[64px] items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="skeleton-pulse size-8 shrink-0 rounded-[8px] bg-[var(--chip)]" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="skeleton-pulse h-3.5 w-28 rounded-[4px] bg-[var(--chip)]" />
                        <div className="skeleton-pulse h-3 w-24 rounded-[4px] bg-[var(--chip)]" />
                      </div>
                    </div>
                    <span className="skeleton-pulse h-[26px] w-[42px] shrink-0 rounded-full bg-[var(--chip)]" />
                  </div>
                ))}
              </BrowserGroup>
              {core.slowLoading ? (
                <p className="mt-3 px-3.5 text-[12px] leading-[1.45] text-muted-foreground">
                  {t('home.stillSearching')}
                </p>
              ) : (
                <div
                  aria-hidden="true"
                  className="skeleton-pulse mt-3.5 ml-3.5 h-3.5 w-60 rounded-[4px] bg-[var(--chip)]"
                />
              )}
            </div>
          ) : emptyVariant ? (
            <EmptyState
              variant={emptyVariant}
              errorCode={core.loadError?.code}
              errorDetail={core.loadError?.detail}
              onAction={
                emptyVariant === 'load-failed'
                  ? () => void core.refresh()
                  : emptyVariant === 'no-donors'
                    ? () => void handleOpenChromePage()
                    : () => void handleAddManual()
              }
            />
          ) : (
            <>
              <BrowserGroup>
                {core.targets.map((browser) => (
                  <BrowserRow
                    key={browser.id}
                    browser={browser}
                    expanded={expandedId === browser.id}
                    checking={core.checkingIds.has(browser.id)}
                    checkResult={core.checkResults[browser.id]}
                    onToggleExpand={() =>
                      setExpandedId((cur) => (cur === browser.id ? null : browser.id))
                    }
                    onToggleSwitch={(checked) => void core.toggle(browser.id, checked)}
                    onRestart={() => void core.restart(browser.id)}
                    onVerify={() => void core.check(browser.id)}
                    onRetry={() => void core.enable(browser.id)}
                  />
                ))}
              </BrowserGroup>

              {primaryDonorName && <SourceNote primarySourceName={primaryDonorName} />}
              {core.builtIn.length > 0 && (
                <p className="mt-2 px-3.5 text-[12px] leading-[1.45] text-muted-foreground">
                  {t('home.builtIn', { browsers: core.builtIn.join(', ') })}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <FooterBar
        onOpenLimits={() => {
          rememberFocusedTrigger();
          setLimitsOpen(true);
        }}
        onOpenSettings={() => {
          rememberFocusedTrigger();
          setSettingsOpen(true);
        }}
      />

      <LimitsDialog
        open={limitsOpen}
        onOpenChange={setLimitsOpen}
        onCloseAutoFocus={restoreTriggerFocus}
      />

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onCloseAutoFocus={restoreTriggerFocus}
        watchInBackground={core.settings.watchInBackground}
        onToggleWatch={(checked) => void core.updateSettings({ watchInBackground: checked })}
        onThemeChange={(theme) => void core.updateSettings({ theme })}
        onLangChange={(lang) => void core.updateSettings({ lang })}
        onAddManual={() => void handleAddManual()}
        onUninstall={() => toast.info(t('toast.uninstall'))}
      />

      {/* NeedsElevation confirmation dialog */}
      <Dialog
        open={Boolean(core.elevationTarget)}
        onOpenChange={(open) => {
          if (!open) core.dismissElevation();
        }}
      >
        <DialogContent className="max-w-[380px] rounded-[16px] border border-[var(--hairline)] bg-card p-5 shadow-none">
          <DialogHeader className="text-left">
            <DialogTitle className="text-[16px] font-semibold text-foreground">
              {t('elevationDialog.title')}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">
              {t('elevationDialog.body', { browser: core.elevationTarget?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={core.dismissElevation}
              className="h-[32px] rounded-[8px] border-0 bg-[var(--chip)] px-3.5 text-[12px] font-semibold text-foreground hover:bg-[var(--surface-hover)]"
            >
              {t('elevationDialog.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => void core.confirmElevation()}
              className="h-[32px] rounded-[8px] bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {t('elevationDialog.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Browser is running and holds the DRM files: offer to close it */}
      <Dialog
        open={Boolean(core.closeBrowserTarget)}
        onOpenChange={(open) => {
          if (!open) core.dismissCloseBrowser();
        }}
      >
        <DialogContent className="max-w-[380px] rounded-[16px] border border-[var(--hairline)] bg-card p-5 shadow-none">
          <DialogHeader className="text-left">
            <DialogTitle className="text-[16px] font-semibold text-foreground">
              {t('closeDialog.title')}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">
              {t('closeDialog.body', { browser: core.closeBrowserTarget?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={core.dismissCloseBrowser}
              className="h-[32px] rounded-[8px] border-0 bg-[var(--chip)] px-3.5 text-[12px] font-semibold text-foreground hover:bg-[var(--surface-hover)]"
            >
              {t('closeDialog.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => void core.confirmCloseBrowser()}
              className="h-[32px] rounded-[8px] bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {t('closeDialog.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manually-installed ("adopted") browser removal confirmation dialog */}
      <Dialog
        open={Boolean(core.adoptedConfirmTarget)}
        onOpenChange={(open) => {
          if (!open) core.dismissAdoptedConfirm();
        }}
      >
        <DialogContent className="max-w-[380px] rounded-[16px] border border-[var(--hairline)] bg-card p-5 shadow-none">
          <DialogHeader className="text-left">
            <DialogTitle className="text-[16px] font-semibold text-foreground">
              {t('adoptedDialog.title', { browser: core.adoptedConfirmTarget?.name ?? '' })}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] leading-[1.45] text-muted-foreground">
              {t('adoptedDialog.body')}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={core.dismissAdoptedConfirm}
              className="h-[32px] rounded-[8px] border-0 bg-[var(--chip)] px-3.5 text-[12px] font-semibold text-foreground hover:bg-[var(--surface-hover)]"
            >
              {t('adoptedDialog.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => void core.confirmRemoveAdopted()}
              className="h-[32px] rounded-[8px] bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {t('adoptedDialog.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
