import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface AuthShellProps {
  title: string;
  children: ReactNode;
}

export function AuthShell({ title, children }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-10 text-ink">
      <div className="w-full max-w-auth">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 font-display text-2xl font-semibold text-ink"
          >
            <span className="inline-block h-3 w-3 rounded-full bg-accent ring-1 ring-ink/20" aria-hidden="true" />
            <span>Box Office</span>
          </Link>
        </div>
        <main className="hum-surface rounded-card border border-rule p-6 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
