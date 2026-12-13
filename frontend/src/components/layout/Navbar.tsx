import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'inline-flex min-h-[44px] items-center rounded-control px-3 py-2 text-base font-semibold',
    'transition-[background-color,color] duration-micro ease-out',
    isActive ? 'bg-stub text-accent' : 'text-ink hover:bg-stub',
  ].join(' ');
}

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-[300] border-b border-rule bg-stock">
      <div className="mx-auto flex max-w-container items-center justify-between gap-4 px-4 py-2 sm:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="font-display text-xl font-bold text-ink">
            Box Office
          </Link>
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/my-bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {isAdmin ? (
              <NavLink to="/admin/events" className={navLinkClass}>
                Manage Events
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="hidden items-center gap-3 sm:flex">
          {user ? <span className="text-sm text-muted">{user.name}</span> : null}
          <button
            type="button"
            onClick={logout}
            className="inline-flex min-h-[44px] items-center rounded-control border border-field-edge bg-stock px-3 py-2 text-sm font-semibold text-ink transition-[background-color] duration-micro ease-out hover:bg-stub"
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
          {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {menuOpen ? (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="border-t border-rule bg-stock px-4 py-3 sm:hidden"
        >
          <div className="flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
              Events
            </NavLink>
            <NavLink to="/my-bookings" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              My Bookings
            </NavLink>
            {isAdmin ? (
              <NavLink
                to="/admin/events"
                className={navLinkClass}
                onClick={() => setMenuOpen(false)}
              >
                Manage Events
              </NavLink>
            ) : null}
            <div className="mt-2 flex items-center justify-between border-t border-rule pt-3">
              {user ? <span className="text-sm text-muted">{user.name}</span> : <span />}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="inline-flex min-h-[44px] items-center rounded-control border border-field-edge bg-stock px-3 py-2 text-sm font-semibold text-ink hover:bg-stub"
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
