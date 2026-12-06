import { useT } from '@/i18n/useT';
import { cn } from '@/lib/utils';

interface LimitsNoteProps {
  className?: string;
}

export function LimitsNote({ className }: LimitsNoteProps) {
  const { t } = useT();

  return (
    <section className={cn('space-y-2', className)}>
      <h3 className="text-[14px] font-semibold text-foreground">{t('help.worksTitle')}</h3>

      <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-card">
        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="size-[7px] shrink-0 rounded-full bg-[var(--status-ok)]"
            />
            <span className="text-[13px] font-semibold text-foreground">
              {t('help.worksOkLabel')}
            </span>
          </div>
          <p className="mt-1 pl-[15px] text-[13px] leading-[1.45] text-muted-foreground">
            {t('help.worksOkList')}
          </p>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="size-[7px] shrink-0 rounded-full bg-[var(--status-idle)]"
            />
            <span className="text-[13px] font-semibold text-foreground">
              {t('help.worksLimitedLabel')}
            </span>
          </div>
          <p className="mt-1 pl-[15px] text-[13px] leading-[1.45] text-muted-foreground">
            {t('help.worksLimitedList')}
          </p>
        </div>
      </div>
    </section>
  );
}
