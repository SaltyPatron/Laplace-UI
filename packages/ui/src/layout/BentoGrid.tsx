import type { ReactNode } from 'react';
import clsx from 'clsx';
import styles from './BentoGrid.module.css';

export type BentoSpan = 3 | 4 | 5 | 6 | 7 | 8 | 12;

export function BentoGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx(styles.grid, className)}>{children}</div>;
}

export function BentoCell({
  span = 6,
  className,
  children,
}: {
  span?: BentoSpan;
  className?: string;
  children: ReactNode;
}) {
  return <div className={clsx(styles.item, styles[`span-${span}`], className)}>{children}</div>;
}
