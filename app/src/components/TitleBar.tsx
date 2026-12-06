import React from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Icon } from '@/components/ui/icon';
import { useT } from '@/i18n/useT';

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

interface TitleBarProps {
  title?: string;
  rightSlot?: React.ReactNode;
}

export function TitleBar({ title, rightSlot }: TitleBarProps) {
  const { t } = useT();

  const handleMinimize = () => {
    if (!isTauri()) return;
    void getCurrentWindow().minimize();
  };

  const handleClose = () => {
    if (!isTauri()) return;
    void getCurrentWindow().close();
  };

  return (
    <header className="flex h-10 shrink-0 items-center bg-background pl-4 pr-1.5 select-none">
      <div
        data-tauri-drag-region
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="flex h-full flex-1 items-center gap-2 text-[12px] font-semibold text-muted-foreground"
      >
        <Logo size={16} className="pointer-events-none shrink-0" />
        {title ?? t('app.name')}
      </div>

      <div className="flex items-center gap-0.5">
        {rightSlot}
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('window.minimize')}
          onClick={handleMinimize}
          className="inline-flex h-8 w-10 items-center justify-center rounded-[6px] text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon icon={Minus} size={16} />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('window.close')}
          onClick={handleClose}
          className="inline-flex h-8 w-10 items-center justify-center rounded-[6px] text-muted-foreground transition-colors hover:bg-[var(--status-err)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon icon={X} size={16} />
        </button>
      </div>
    </header>
  );
}
