import { useT } from '@/i18n/useT';

interface SourceNoteProps {
  primarySourceName: string;
}

export function SourceNote({ primarySourceName }: SourceNoteProps) {
  const { t } = useT();

  return (
    <p className="mt-3 px-3.5 text-[12px] leading-[1.45] text-muted-foreground">
      {t('sourceNote.from', { browser: primarySourceName })}
    </p>
  );
}
