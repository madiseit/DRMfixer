import * as React from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from 'lucide-react';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/design/theme';

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolved } = useTheme();

  return (
    <Sonner
      theme={resolved}
      className="toaster group"
      icons={{
        success: <Icon icon={CircleCheckIcon} size={16} />,
        info: <Icon icon={InfoIcon} size={16} />,
        warning: <Icon icon={TriangleAlertIcon} size={16} />,
        error: <Icon icon={OctagonXIcon} size={16} />,
        loading: <Icon icon={Loader2Icon} size={16} className="animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'cn-toast !shadow-none !border !border-[var(--hairline)]',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
