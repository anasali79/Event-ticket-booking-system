import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <main className="mx-auto flex min-h-screen max-w-measure flex-col justify-center px-4 py-12">
      <h1 className="font-display text-2xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 text-base text-muted">
        The page you requested does not exist or may have moved.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-control border border-accent bg-accent px-4 py-2 text-base font-semibold text-accent-ink hover:bg-accent-hover"
        >
          Go to events
        </Link>
      </div>
    </main>
  );
}
