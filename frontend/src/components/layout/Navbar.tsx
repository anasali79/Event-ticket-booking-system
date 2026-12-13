import { Menu, Moon, Sun, Ticket, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'inline-flex min-h-[44px] items-center whitespace-nowrap rounded-control px-3.5 py-2 text-sm font-semibold sm:text-base md:px-4',
    'motion-safe:transition-[background-color,color,box-shadow,transform] duration-short ease-snap motion-reduce:transition-none',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.98]',
    isActive
      ? 'bg-accent text-accent-ink shadow-[inset_0_0_0_1px_oklab(0.2_-0.0036_-0.0135/0.16),0_2px_0_0_var(--color-accent-deep)]'
      : 'text-ink hover:bg-stub',
  ].join(' ');
}

interface NavLinksProps {
  isAuthenticated: boolean;
  isAdmin: boolean;
  onNavigate?: () => void;
}

function NavLinks({ isAuthenticated, isAdmin, onNavigate }: NavLinksProps) {
  return (
    <>
      <NavLink to="/" end className={navLinkClass} onClick={onNavigate}>
        Home
      </NavLink>
      <NavLink to="/events" className={navLinkClass} onClick={onNavigate}>
        Events
      </NavLink>
      {isAuthenticated ? (
        <NavLink to="/my-bookings" className={navLinkClass} onClick={onNavigate}>
          My Bookings
        </NavLink>
      ) : null}
      {isAuthenticated && isAdmin ? (
        <NavLink to="/admin/events" className={navLinkClass} onClick={onNavigate}>
          Manage Events
        </NavLink>
      ) : null}
    </>
  );
}

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isDark = theme === 'dark';
  const themeToggleLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <header
      className={[
        'sticky top-0 z-[300] border-b',
        'motion-safe:transition-[background-color,border-color,box-shadow,backdrop-filter] duration-short ease-snap motion-reduce:transition-none',
        scrolled
          ? 'hum-nav-glass-scrolled backdrop-blur-2xl shadow-card'
          : 'hum-nav-glass backdrop-blur-xl',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-container items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
        <div className="flex min-w-0 items-center gap-4 md:gap-6">
          <Link
            to="/"
            className="group inline-flex min-h-[44px] items-center gap-2.5 whitespace-nowrap font-display text-xl font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-ink ring-1 ring-ink/15 motion-safe:transition-transform duration-micro ease-spring group-hover:-rotate-6 group-hover:scale-105 motion-reduce:transition-none">
              <Ticket className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Box Office</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hum-nav-pill-glass hidden items-center gap-1 rounded-stock p-1 backdrop-blur-md sm:flex"
          >
            <NavLinks isAuthenticated={isAuthenticated} isAdmin={isAdmin} />
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label={themeToggleLabel}
            onClick={toggleTheme}
            className="hum-btn hum-btn-secondary inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink"
          >
            {isDark ? (
              <Sun className="h-5 w-5 motion-safe:transition-transform duration-short ease-snap hover:rotate-45 motion-reduce:transition-none" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5 motion-safe:transition-transform duration-short ease-snap hover:-rotate-12 motion-reduce:transition-none" aria-hidden="true" />
            )}
          </button>

          <div className="hidden items-center gap-2.5 sm:flex">
            {isAuthenticated ? (
              <>
                {user ? (
                  <span className="hidden max-w-[160px] truncate text-sm font-medium text-muted md:inline">
                    {user.name}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={logout}
                  className="hum-btn hum-btn-secondary inline-flex min-h-[44px] items-center whitespace-nowrap px-4 py-2 text-sm font-semibold text-ink"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-control px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-micro ease-out hover:bg-stub focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-[0.98]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="hum-btn hum-btn-primary inline-flex min-h-[44px] items-center whitespace-nowrap px-4 py-2 text-sm font-semibold"
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="hum-btn hum-btn-secondary inline-flex h-11 w-11 items-center justify-center text-ink sm:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="animate-nav-drawer hum-nav-drawer-glass px-4 py-3 backdrop-blur-xl sm:hidden"
        >
          <div className="flex flex-col gap-1">
            <NavLinks
              isAuthenticated={isAuthenticated}
              isAdmin={isAdmin}
              onNavigate={() => setMenuOpen(false)}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
              {isAuthenticated ? (
                <>
                  {user ? (
                    <span className="min-w-0 truncate text-sm text-muted">{user.name}</span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="hum-btn hum-btn-secondary inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-4 py-2 text-sm font-semibold text-ink"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <div className="flex w-full items-center gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="hum-btn hum-btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center px-4 py-2 text-sm font-semibold text-ink"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="hum-btn hum-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center px-4 py-2 text-sm font-semibold"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
