import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { AdminRoute } from './AdminRoute';
import { ProtectedRoute } from './ProtectedRoute';

function makeAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isAdmin: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };
}

function LoginProbe() {
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;
  return <div data-testid="login-page">from:{state?.from?.pathname ?? 'none'}</div>;
}

describe('Route guards', () => {
  it('should redirect unauthenticated users accessing /events or /my-bookings to /login while preserving from location', () => {
    const { unmount } = render(
      <AuthContext.Provider value={makeAuthValue({ isAuthenticated: false })}>
        <MemoryRouter initialEntries={['/events']}>
          <Routes>
            <Route path="/login" element={<LoginProbe />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/events" element={<div>Events Content</div>} />
              <Route path="/my-bookings" element={<div>Bookings Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId('login-page')).toHaveTextContent('from:/events');
    unmount();

    render(
      <AuthContext.Provider value={makeAuthValue({ isAuthenticated: false })}>
        <MemoryRouter initialEntries={['/my-bookings']}>
          <Routes>
            <Route path="/login" element={<LoginProbe />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/events" element={<div>Events Content</div>} />
              <Route path="/my-bookings" element={<div>Bookings Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByTestId('login-page')).toHaveTextContent('from:/my-bookings');
  });

  it('should render protected content for authenticated users', () => {
    render(
      <AuthContext.Provider
        value={makeAuthValue({
          isAuthenticated: true,
          user: {
            id: 'u-1',
            name: 'Anas',
            email: 'anas@example.com',
            role: 'user',
            createdAt: '2026-12-20T10:00:00.000Z',
          },
        })}
      >
        <MemoryRouter initialEntries={['/my-bookings']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/my-bookings" element={<div>Bookings Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Bookings Content')).toBeInTheDocument();
  });

  it('should show Forbidden page when non-admin accesses AdminRoute and allow admins', () => {
    const { rerender } = render(
      <AuthContext.Provider
        value={makeAuthValue({
          isAuthenticated: true,
          isAdmin: false,
          user: {
            id: 'u-1',
            name: 'Anas',
            email: 'anas@example.com',
            role: 'user',
            createdAt: '2026-12-20T10:00:00.000Z',
          },
        })}
      >
        <MemoryRouter initialEntries={['/admin/events']}>
          <Routes>
            <Route element={<AdminRoute />}>
              <Route path="/admin/events" element={<div>Admin Panel</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /access restricted/i })).toBeInTheDocument();

    rerender(
      <AuthContext.Provider
        value={makeAuthValue({
          isAuthenticated: true,
          isAdmin: true,
          user: {
            id: 'a-1',
            name: 'Admin',
            email: 'admin@example.com',
            role: 'admin',
            createdAt: '2026-12-20T10:00:00.000Z',
          },
        })}
      >
        <MemoryRouter initialEntries={['/admin/events']}>
          <Routes>
            <Route element={<AdminRoute />}>
              <Route path="/admin/events" element={<div>Admin Panel</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Admin Panel')).toBeInTheDocument();
  });
});
