import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { useT } from '@/i18n/useT';
import { LimitsNote } from './LimitsNote';

interface LimitsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

function renderBoldTerms(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

const FAQ_KEYS = ['1', '2', '3', '4'] as const;

export function LimitsDialog({ open, onOpenChange, onCloseAutoFocus }: LimitsDialogProps) {
  const { t } = useT();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="flex max-h-[calc(100vh-32px)] w-[calc(100vw-24px)] max-w-[456px] flex-col gap-0 overflow-hidden rounded-[16px] border border-[var(--hairline)] bg-background p-0 shadow-none sm:max-w-[456px]"
      >
        <DialogHeader className="shrink-0 border-b border-[var(--hairline)] px-5 pt-4 pb-3 pr-12 text-left">
          <DialogTitle className="text-[16px] font-semibold text-foreground">
            {t('help.title')}
          </DialogTitle>
          <DialogDescription className="sr-only">{t('help.problemTitle')}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Block 1: Problem & DRM/Widevine explanation */}
          <section className="space-y-2">
            <h3 className="text-[14px] font-semibold text-foreground">{t('help.problemTitle')}</h3>
            <p className="text-[13px] leading-[1.45] text-foreground/90">
              {renderBoldTerms(t('help.problemP1'))}
            </p>
            <p className="text-[13px] leading-[1.45] text-muted-foreground">
              {t('help.problemP2')}
            </p>
          </section>

          {/* Block 2: What DRMfixer does + keeping it working */}
          <section className="space-y-2">
            <h3 className="text-[14px] font-semibold text-foreground">{t('help.whatTitle')}</h3>
            <p className="text-[13px] leading-[1.45] text-foreground/90">{t('help.whatBody')}</p>
            <p className="text-[13px] leading-[1.45] text-muted-foreground">
              <strong className="font-semibold text-foreground">{t('help.keepTitle')}</strong>{' '}
              {t('help.keepBody')}
            </p>
          </section>

          {/* Block 3: Honest compatibility list */}
          <LimitsNote />

          {/* Bottom FAQ accordion (closed by default) */}
          <section className="space-y-2">
            <h3 className="text-[14px] font-semibold text-foreground">{t('help.faqTitle')}</h3>
            <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[12px] border border-[var(--hairline)] bg-card">
              {FAQ_KEYS.map((id) => (
                <Collapsible key={id} defaultOpen={false}>
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="group/faq flex min-h-10 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-[var(--surface-hover)] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span>{t(`help.faq.q${id}`)}</span>
                      <Icon
                        icon={ChevronRight}
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-muted-foreground transition-transform duration-150 group-data-[state=open]/faq:rotate-90 motion-reduce:transition-none"
                      />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-3.5 pb-3 text-[13px] leading-[1.45] text-muted-foreground">
                    {t(`help.faq.a${id}`)}
                  </CollapsibleContent>
                </Collapsible>
              ))}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
