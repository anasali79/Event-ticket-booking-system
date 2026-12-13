import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <main className="mx-auto flex min-h-screen max-w-measure flex-col justify-center px-4 py-12">
      <div className="hum-surface rounded-card border border-rule p-8">
        <h1 className="font-display text-2xl font-semibold text-ink">Page not found</h1>
        <p className="mt-2 text-base text-muted">
          The page you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/"
            className="hum-btn hum-btn-primary inline-flex min-h-[44px] items-center px-5 py-2.5 text-base font-semibold"
          >
            Go home
          </Link>
          <Link
            to="/events"
            className="hum-btn hum-btn-secondary inline-flex min-h-[44px] items-center px-5 py-2.5 text-base font-semibold text-ink"
          >
            Browse events
          </Link>
        </div>
      </div>
    </main>
  );
}
