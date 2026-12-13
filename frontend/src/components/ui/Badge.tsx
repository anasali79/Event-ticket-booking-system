import type { ReactNode } from 'react';

export type BadgeTone = 'confirmed' | 'cancelled' | 'lowStock' | 'neutral';

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  confirmed: 'border-confirmed-border bg-confirmed-bg text-confirmed',
  cancelled: 'border-cancelled-border bg-cancelled-bg text-cancelled',
  lowStock: 'border-low-stock-border bg-low-stock-bg text-low-stock',
  neutral: 'border-rule bg-stub text-ink',
};

export function Badge({ tone = 'neutral', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-control border px-2.5 py-0.5 text-sm font-semibold ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
