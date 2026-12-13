import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'inline-flex min-h-[44px] items-center whitespace-nowrap rounded-control px-2.5 py-2 text-base font-semibold md:px-3',
    'transition-[background-color,color] duration-micro ease-out',
    isActive ? 'bg-stub text-accent' : 'text-ink hover:bg-stub',
  ].join(' ');
}

interface NavLinksProps {
  isAdmin: boolean;
  onNavigate?: () => void;
}

function NavLinks({ isAdmin, onNavigate }: NavLinksProps) {
  return (
    <>
      <NavLink to="/" end className={navLinkClass} onClick={onNavigate}>
        Events
      </NavLink>
      <NavLink to="/my-bookings" className={navLinkClass} onClick={onNavigate}>
        My Bookings
      </NavLink>
      {isAdmin ? (
        <NavLink to="/admin/events" className={navLinkClass} onClick={onNavigate}>
          Manage Events
        </NavLink>
      ) : null}
    </>
  );
}

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const isDark = theme === 'dark';
  const themeToggleLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <header className="sticky top-0 z-[300] border-b border-rule bg-stock">
      <div className="mx-auto flex max-w-container items-center justify-between gap-4 px-4 py-2 sm:px-8">
        <div className="flex min-w-0 items-center gap-4 md:gap-6">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center whitespace-nowrap font-display text-xl font-bold text-ink"
          >
            Box Office
          </Link>
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
            <NavLinks isAdmin={isAdmin} />
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label={themeToggleLabel}
            onClick={toggleTheme}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-field-edge bg-stock text-ink transition-[background-color] duration-micro ease-out hover:bg-stub"
          >
            {isDark ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <div className="hidden items-center gap-3 sm:flex">
            {user ? (
              <span className="hidden max-w-[160px] truncate text-sm text-muted md:inline">
                {user.name}
              </span>
            ) : null}
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-control border border-field-edge bg-stock px-3 py-2 text-sm font-semibold text-ink transition-[background-color] duration-micro ease-out hover:bg-stub"
            >
              Sign out
            </button>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-field-edge bg-stock text-ink sm:hidden"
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
          className="border-t border-rule bg-stock px-4 py-3 sm:hidden"
        >
          <div className="flex flex-col gap-1">
            <NavLinks isAdmin={isAdmin} onNavigate={() => setMenuOpen(false)} />
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-rule pt-3">
              {user ? <span className="min-w-0 truncate text-sm text-muted">{user.name}</span> : <span />}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-control border border-field-edge bg-stock px-3 py-2 text-sm font-semibold text-ink hover:bg-stub"
              >
                Sign out
              </button>
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
