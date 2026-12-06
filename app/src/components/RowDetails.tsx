import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useT } from '@/i18n/useT';
import type { TargetBrowserItem } from './types';

interface RowDetailsProps {
  browser: TargetBrowserItem;
  checking?: boolean;
  checkResult?: { ok: boolean };
  onRestart?: () => void;
  onVerify?: () => void;
  onRetry?: () => void;
}

export function RowDetails({
  browser,
  checking,
  checkResult,
  onRestart,
  onVerify,
  onRetry,
}: RowDetailsProps) {
  const { t, lang } = useT();
  const errorMessage = browser.errorCode ? t(`error.${browser.errorCode}`) : browser.error;
  const versionText = browser.cdmVersion || '—';
  const isBusy = browser.status === 'working' || browser.status === 'fixing';
  const checkMessage = checkResult
    ? checkResult.ok
      ? lang === 'en'
        ? 'Protected video is working'
        : 'Защищённое видео работает'
      : lang === 'en'
        ? 'Could not verify, restart the browser and try again'
        : 'Не удалось проверить, перезапустите браузер и повторите'
    : undefined;

  return (
    <div className="border-t border-[var(--hairline)] bg-card pt-2.5 pr-3.5 pb-3 pl-[58px]">
      <dl className="grid grid-cols-[142px_1fr] gap-y-1 text-[12px]">
        <dt className="text-muted-foreground">{t('rowDetails.source')}</dt>
        <dd className="text-foreground">{browser.sourceName || '—'}</dd>

        <dt className="text-muted-foreground">{t('rowDetails.version')}</dt>
        <dd className="min-w-0">
          {browser.filePath ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  className="inline-block cursor-text select-text rounded-[4px] text-[12px] text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {versionText}
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-[360px] cursor-text select-text break-all font-mono text-[11px]">
                {browser.filePath}
              </TooltipContent>
            </Tooltip>
          ) : (
            <span className="cursor-text select-text text-[12px] text-foreground tabular-nums">
              {versionText}
            </span>
          )}
        </dd>

        <dt className="text-muted-foreground">{t('rowDetails.updates')}</dt>
        <dd className="text-foreground">{t('rowDetails.updatesValue')}</dd>
      </dl>

      {browser.status === 'failed' && errorMessage && (
        <p className="mt-2.5 cursor-text select-text text-[12px] leading-snug text-[var(--status-err-text)]">
          {errorMessage}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap gap-2">
        {browser.status === 'needs-restart' && (
          <Button
            type="button"
            disabled={isBusy}
            onClick={onRestart}
            className="h-8 rounded-[8px] bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {t('rowDetails.restart', { browser: browser.name })}
          </Button>
        )}

        {browser.status === 'failed' && (
          <Button
            type="button"
            disabled={isBusy}
            onClick={onRetry}
            className="h-8 rounded-[8px] bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {t('rowDetails.retry')}
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          disabled={isBusy || checking}
          onClick={onVerify}
          className="h-8 rounded-[8px] border-0 bg-[var(--chip)] px-3.5 text-[12px] font-semibold text-foreground hover:bg-[var(--surface-hover)]"
        >
          {checking ? t('rowDetails.verifying') : t('rowDetails.verify')}
        </Button>
      </div>

      {checkMessage && (
        <p
          aria-live="polite"
          className={
            checkResult?.ok
              ? 'mt-2 text-[12px] leading-snug text-[var(--status-ok-text)]'
              : 'mt-2 text-[12px] leading-snug text-[var(--status-err-text)]'
          }
        >
          {checkMessage}
        </p>
      )}
    </div>
  );
}
