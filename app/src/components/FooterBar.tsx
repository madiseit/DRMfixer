import { Settings } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { useT } from '@/i18n/useT';

interface FooterBarProps {
  onOpenLimits: () => void;
  onOpenSettings: () => void;
}

export function FooterBar({ onOpenLimits, onOpenSettings }: FooterBarProps) {
  const { t } = useT();

  return (
    <footer className="mt-auto flex shrink-0 items-center justify-between px-7 pt-6 pb-[18px]">
      <button
        type="button"
        onClick={onOpenLimits}
        className="inline-flex min-h-8 items-center rounded-[6px] px-1 -ml-1 text-[13px] font-medium text-link transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('footer.howItWorks')}
      </button>

      <button
        type="button"
        onClick={onOpenSettings}
        aria-label={t('footer.settings')}
        className="inline-flex size-8 items-center justify-center rounded-[8px] text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon icon={Settings} size={18} />
      </button>
    </footer>
  );
}
