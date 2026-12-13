import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function ForbiddenPage() {
  useDocumentTitle('Access restricted');

  return (
    <section className="mx-auto max-w-measure py-12">
      <div className="hum-surface rounded-card border border-rule p-8">
        <h1 className="font-display text-2xl font-semibold text-ink">Access restricted</h1>
        <p className="mt-2 text-base text-muted">
          You do not have permission to view this page. Sign in with an admin account or return to
          the events programme.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/events"
            className="hum-btn hum-btn-primary inline-flex min-h-[44px] items-center px-5 py-2.5 text-base font-semibold"
          >
            Back to events
          </Link>
          <Link
            to="/"
            className="hum-btn hum-btn-secondary inline-flex min-h-[44px] items-center px-5 py-2.5 text-base font-semibold text-ink"
          >
            Go home
          </Link>
        </div>
      </div>
    </section>
  );
}
