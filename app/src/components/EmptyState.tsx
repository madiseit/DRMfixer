import { useState } from 'react';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/utils';
import type { CoreErrorCode } from '@/platform/coreApi';

export type EmptyVariant = 'no-donors' | 'no-targets' | 'load-failed';

interface EmptyStateProps {
  variant: EmptyVariant;
  errorCode?: CoreErrorCode;
  errorDetail?: string;
  onAction: () => void;
  className?: string;
}

export function EmptyState({
  variant,
  errorCode,
  errorDetail,
  onAction,
  className,
}: EmptyStateProps) {
  const { t } = useT();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const title =
    variant === 'no-donors'
      ? t('empty.noDonorsTitle')
      : variant === 'load-failed'
        ? t('empty.loadFailedTitle')
        : t('empty.noTargetsTitle');

  const body =
    variant === 'no-donors'
      ? t('empty.noDonorsBody')
      : variant === 'load-failed'
        ? t(`error.${errorCode ?? 'load-failed'}`)
        : t('empty.noTargetsBody');

  const actionLabel =
    variant === 'no-donors'
      ? t('empty.noDonorsAction')
      : variant === 'load-failed'
        ? t('empty.loadFailedAction')
        : t('empty.noTargetsAction');

  return (
    <div className={cn('px-1 py-4 text-left', className)}>
      <h3 className="text-[14px] font-semibold text-foreground">{title}</h3>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{body}</p>

      <div className="mt-2.5 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onAction}
          className="inline-flex min-h-8 items-center rounded-[6px] text-[13px] font-medium text-link transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {actionLabel}
        </button>

        {variant === 'load-failed' && (errorCode || errorDetail) && (
          <button
            type="button"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((prev) => !prev)}
            className="inline-flex min-h-8 items-center rounded-[6px] text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t('empty.loadFailedDetails')}
          </button>
        )}
      </div>

      {variant === 'load-failed' && detailsOpen && (errorCode || errorDetail) && (
        <div className="mt-2 rounded-[10px] border border-[var(--hairline)] bg-card px-3 py-2 font-mono text-[11px] text-muted-foreground select-text cursor-text">
          {errorCode && <div>{errorCode}</div>}
          {errorDetail && <div className="mt-0.5 break-all">{errorDetail}</div>}
        </div>
      )}
    </div>
  );
}
