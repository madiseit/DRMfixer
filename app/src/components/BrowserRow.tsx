import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '@/components/ui/icon';
import { Switch } from '@/components/ui/switch';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/utils';
import { BrowserIcon } from './BrowserIcon';
import { RowDetails } from './RowDetails';
import type { RowStatus, TargetBrowserItem } from './types';

interface BrowserRowProps {
  browser: TargetBrowserItem;
  expanded: boolean;
  checking?: boolean;
  checkResult?: { ok: boolean };
  onToggleExpand: () => void;
  onToggleSwitch: (checked: boolean) => void;
  onRestart?: () => void;
  onVerify?: () => void;
  onRetry?: () => void;
}

function getStatusLabel(status: RowStatus, t: ReturnType<typeof useT>['t']): string {
  switch (status) {
    case 'ok':
      return t('rowStatus.ok');
    case 'needs-restart':
      return t('rowStatus.needsRestart');
    case 'working':
      return t('rowStatus.working');
    case 'fixing':
      return t('rowStatus.fixing');
    case 'failed':
      return t('rowStatus.failed');
    case 'off':
    default:
      return t('rowStatus.off');
  }
}

function StatusIndicator({
  status,
  browserName,
  native,
}: {
  status: RowStatus;
  browserName: string;
  native?: boolean;
}) {
  const { t } = useT();
  const showNative = Boolean(native) && status === 'off';
  const label = showNative ? t('rowStatus.native') : getStatusLabel(status, t);
  const prevStatusRef = useRef<RowStatus>(status);
  const [liveMessage, setLiveMessage] = useState('');

  useEffect(() => {
    if (prevStatusRef.current !== status) {
      prevStatusRef.current = status;
      setLiveMessage(`${browserName}: ${label}`);
    }
  }, [browserName, label, status]);

  const iconNode =
    status === 'working' ? (
      <Icon
        icon={Loader2}
        size={16}
        aria-hidden="true"
        className="shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none"
      />
    ) : status === 'fixing' ? (
      <Icon
        icon={Loader2}
        size={16}
        aria-hidden="true"
        className="shrink-0 animate-spin text-[var(--status-warn)] motion-reduce:animate-none"
      />
    ) : (
      <i
        aria-hidden="true"
        className={cn(
          'size-[7px] shrink-0 rounded-full',
          status === 'ok' && 'bg-[var(--status-ok)]',
          status === 'needs-restart' && 'bg-[var(--status-warn)]',
          status === 'failed' && 'bg-[var(--status-err)]',
          status === 'off' && !showNative && 'bg-[var(--status-idle)]',
          status === 'off' && showNative && 'bg-[var(--status-ok)]',
        )}
      />
    );

  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
      {iconNode}
      <span>{label}</span>
      <span className="sr-only" aria-live="polite">
        {liveMessage}
      </span>
    </span>
  );
}

export function BrowserRow({
  browser,
  expanded,
  checking,
  checkResult,
  onToggleExpand,
  onToggleSwitch,
  onRestart,
  onVerify,
  onRetry,
}: BrowserRowProps) {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const isBusy = browser.status === 'working' || browser.status === 'fixing';
  const statusLabel = getStatusLabel(browser.status, t);

  return (
    <div>
      <div className="flex min-h-[64px] items-center gap-2 pr-3.5 transition-colors hover:bg-[var(--surface-hover)]">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={expanded}
          aria-label={`${browser.name}, ${statusLabel}`}
          onClick={onToggleExpand}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleExpand();
            }
          }}
          className="flex min-h-[64px] min-w-0 flex-1 cursor-default items-center gap-3 rounded-[8px] py-3 pl-3.5 pr-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <BrowserIcon
            name={browser.name}
            browserId={browser.iconHint ?? browser.id}
            exePath={browser.exePath}
            decorative
          />
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[14px] leading-tight font-semibold text-foreground">
              {browser.name}
            </b>
            <StatusIndicator
              status={browser.status}
              browserName={browser.name}
              native={browser.nativeDrm}
            />
          </div>
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.stopPropagation();
            }
          }}
          className="shrink-0"
        >
          <Switch
            checked={browser.enabled}
            disabled={isBusy}
            aria-busy={isBusy}
            onCheckedChange={onToggleSwitch}
            aria-label={t('rowDetails.switchLabel', { browser: browser.name })}
            className="relative before:absolute before:-inset-y-1.5 before:inset-x-0"
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="details"
            initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.12 }
                : { type: 'spring', stiffness: 320, damping: 30 }
            }
            className="overflow-hidden"
          >
            <RowDetails
              browser={browser}
              checking={checking}
              checkResult={checkResult}
              onRestart={onRestart}
              onVerify={onVerify}
              onRetry={onRetry}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
