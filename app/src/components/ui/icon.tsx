import type { LucideIcon, LucideProps } from 'lucide-react';

export interface IconProps extends Omit<LucideProps, 'ref'> {
  icon: LucideIcon;
  size?: number;
  strokeWidth?: number;
}

export function Icon({
  icon: Lucide,
  size = 16,
  strokeWidth = 1.75,
  ...props
}: IconProps) {
  return <Lucide size={size} strokeWidth={strokeWidth} {...props} />;
}
