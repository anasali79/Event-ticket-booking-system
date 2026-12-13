import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ThemeProvider } from '../../context/ThemeContext';
import { AuthContext, type AuthContextValue } from '../../context/authContextStore';
import { Navbar } from './Navbar';

function renderNavbar(
  isAdmin: boolean,
  logout = vi.fn(),
  withThemeProvider = false,
  isAuthenticated = true,
) {
  const authValue: AuthContextValue = {
    user: isAuthenticated
      ? {
          id: 'u-1',
          name: 'Anas Ali',
          email: 'anas@example.com',
          role: isAdmin ? 'admin' : 'user',
          createdAt: '2026-12-20T10:00:00.000Z',
        }
      : null,
    token: isAuthenticated ? 'tok' : null,
    isAuthenticated,
    isAdmin: isAuthenticated && isAdmin,
    login: vi.fn(),
    register: vi.fn(),
    logout,
  };

  const tree = (
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return render(withThemeProvider ? <ThemeProvider>{tree}</ThemeProvider> : tree);
}

describe('Navbar', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('should show Home, Events, My Bookings for standard users and hide Manage Events', () => {
    renderNavbar(false);

    expect(screen.getByText('Box Office')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Home' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Events' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'My Bookings' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Manage Events' })).not.toBeInTheDocument();
  });

  it('should show Sign in and Create account for guests without authenticated links', () => {
    renderNavbar(false, vi.fn(), false, false);

    expect(screen.getAllByRole('link', { name: 'Home' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Events' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Sign in' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Create account' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'My Bookings' })).not.toBeInTheDocument();
  });

  it('should show Manage Events link for admin users and trigger logout on Sign out', async () => {
    const user = userEvent.setup();
    const logout = vi.fn();
    renderNavbar(true, logout);

    expect(screen.getAllByRole('link', { name: 'Manage Events' }).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]!);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('should toggle accessible mobile menu and pass axe audit', async () => {
    const user = userEvent.setup();
    const { container } = renderNavbar(false, vi.fn(), true);

    const toggle = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should toggle light and dark theme with accessible aria-label and persistence', async () => {
    const user = userEvent.setup();
    renderNavbar(false, vi.fn(), true);

    const themeBtn = screen.getByRole('button', { name: 'Switch to dark theme' });
    expect(themeBtn).toHaveClass('min-h-[44px]', 'min-w-[44px]');

    await user.click(themeBtn);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('box_office_theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('box_office_theme')).toBe('light');
  });

  it('should apply transparent frosted glassmorphism and transition smoothly on scroll', () => {
    const { container } = renderNavbar(false, vi.fn(), true);
    const header = container.querySelector('header');
    expect(header).toHaveClass('hum-nav-glass', 'backdrop-blur-xl');

    Object.defineProperty(window, 'scrollY', { value: 48, configurable: true });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    expect(header).toHaveClass('hum-nav-glass-scrolled', 'backdrop-blur-2xl', 'shadow-card');

    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(header).toHaveClass('hum-nav-glass');
  });
});
