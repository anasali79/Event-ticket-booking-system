import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Navbar } from './Navbar';

export interface AppLayoutProps {
  fullBleed?: boolean;
}

export function AppLayout({ fullBleed = false }: AppLayoutProps) {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[600] focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Skip to main content
      </a>
      <Navbar />
      <main
        id="main-content"
        className={
          fullBleed
            ? 'flex-1'
            : 'mx-auto w-full max-w-container flex-1 px-4 py-8 sm:px-8'
        }
      >
        <Outlet />
      </main>
      <footer className="border-t border-rule bg-paper-2 py-8">
        <div className="mx-auto flex max-w-container flex-col gap-4 px-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-col gap-1">
            <span className="font-display text-base font-semibold text-ink">Box Office</span>
            <span>Printed-ticket event booking with live seat inventory in INR.</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
            <Link to="/" className="font-semibold text-ink hover:text-accent-2">
              Home
            </Link>
            <Link to="/events" className="font-semibold text-ink hover:text-accent-2">
              Events
            </Link>
            {isAuthenticated ? (
              <Link to="/my-bookings" className="font-semibold text-ink hover:text-accent-2">
                My Bookings
              </Link>
            ) : (
              <Link to="/login" className="font-semibold text-ink hover:text-accent-2">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
