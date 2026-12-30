import type { ReactNode } from 'react';
import clsx from 'clsx';
import styles from './Badge.module.css';

export type BadgeTone = 'neutral' | 'accent' | 'confirmed' | 'contested' | 'refuted' | 'thin' | 'structural';

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  title?: string;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = 'neutral', icon, title, className, children }: BadgeProps) {
  return (
    <span className={clsx(styles.badge, tone !== 'neutral' && styles[tone], className)} title={title}>
      {icon}
      {children}
    </span>
  );
}
