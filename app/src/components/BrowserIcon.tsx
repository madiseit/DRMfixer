import { useState } from 'react';
import { AppWindow } from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { useBrowserIcon } from '@/platform/icons';

interface BrowserIconProps {
  name: string;
  browserId?: string;
  exePath?: string;
  iconDataUrl?: string;
  decorative?: boolean;
  className?: string;
}

export function BrowserIcon({
  name,
  browserId,
  exePath,
  iconDataUrl,
  decorative = false,
  className,
}: BrowserIconProps) {
  const loadedIcon = useBrowserIcon(
    iconDataUrl ? undefined : exePath,
    iconDataUrl ? undefined : browserId,
  );
  const src = iconDataUrl ?? loadedIcon;
  const [imgVisible, setImgVisible] = useState(false);

  return (
    <span
      className={cn(
        'relative inline-flex size-8 shrink-0 items-center justify-center select-none',
        className,
      )}
    >
      {(!src || !imgVisible) && (
        <span
          aria-hidden="true"
          className="inline-flex size-8 items-center justify-center rounded-[8px] bg-[var(--chip)] text-muted-foreground"
        >
          <Icon icon={AppWindow} size={16} strokeWidth={1.5} />
        </span>
      )}
      {src && (
        <img
          src={src}
          alt={decorative ? '' : name}
          aria-hidden={decorative || undefined}
          draggable={false}
          onLoad={() => setImgVisible(true)}
          className={cn(
            'absolute inset-0 size-8 object-contain transition-opacity duration-120 motion-reduce:transition-none',
            imgVisible ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
    </span>
  );
}
