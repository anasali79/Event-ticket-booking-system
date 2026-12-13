import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function ForbiddenPage() {
  useDocumentTitle('Access restricted');

  return (
    <section className="mx-auto max-w-measure py-12">
      <h1 className="font-display text-2xl font-bold text-ink">Access restricted</h1>
      <p className="mt-2 text-base text-muted">
        You do not have permission to view this page. Sign in with an admin account or return to the
        events programme.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center rounded-control border border-field-edge bg-stock px-4 py-2 text-base font-semibold text-ink hover:bg-stub"
        >
          Back to events
        </Link>
      </div>
    </section>
  );
}
