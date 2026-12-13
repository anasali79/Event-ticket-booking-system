import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-ticket border border-rule bg-stock p-6 text-left">
      <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
      {description ? <p className="mt-1.5 text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
