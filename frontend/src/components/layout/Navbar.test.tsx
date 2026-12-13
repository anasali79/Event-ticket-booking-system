import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/authContextStore';
import { Navbar } from './Navbar';

function renderNavbar(isAdmin: boolean, logout = vi.fn()) {
  const authValue: AuthContextValue = {
    user: {
      id: 'u-1',
      name: 'Anas Ali',
      email: 'anas@example.com',
      role: isAdmin ? 'admin' : 'user',
      createdAt: '2026-12-20T10:00:00.000Z',
    },
    token: 'tok',
    isAuthenticated: true,
    isAdmin,
    login: vi.fn(),
    register: vi.fn(),
    logout,
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('Navbar', () => {
  it('should show Events and My Bookings for standard users and hide Manage Events', () => {
    renderNavbar(false);

    expect(screen.getByText('Box Office')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Events' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'My Bookings' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Manage Events' })).not.toBeInTheDocument();
  });

  it('should show Manage Events link for admin users and trigger logout on Sign out', async () => {
    const user = userEvent.setup();
    const logout = vi.fn();
    renderNavbar(true, logout);

    expect(screen.getAllByRole('link', { name: 'Manage Events' }).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]!);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('should toggle accessible mobile menu', async () => {
    const user = userEvent.setup();
    renderNavbar(false);

    const toggle = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });
});
