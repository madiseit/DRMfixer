import React from 'react';
import { cn } from '@/lib/utils';

interface BrowserGroupProps {
  children: React.ReactNode;
  className?: string;
}

export function BrowserGroup({ children, className }: BrowserGroupProps) {
  return (
    <section className={cn('w-full', className)}>
      <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-[14px] border border-[var(--hairline)] bg-card">
        {children}
      </div>
    </section>
  );
}
