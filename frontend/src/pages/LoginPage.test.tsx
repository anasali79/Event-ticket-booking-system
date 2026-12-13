import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as authApi from '../api/auth';
import { AuthProvider } from '../context/AuthContext';
import { clearSession } from '../utils/storage';
import { LoginPage } from './LoginPage';

function renderLogin(initialEntry: string | { pathname: string; state?: unknown } = '/login') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<div>Register Target</div>} />
          <Route path="/events" element={<div>Dashboard Target</div>} />
          <Route path="/my-bookings" element={<div>Bookings Target</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('should render email, password, Sign in button, Register link, set document title, autofocus email, and pass axe accessibility audit', async () => {
    const { container } = renderLogin();

    expect(document.title).toBe('Sign in | Box Office');
    const emailInput = screen.getByLabelText(/email/i);
    expect(emailInput).toHaveFocus();
    expect(emailInput).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText(/password/i)).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/register');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should show required field validation errors on empty submit without calling API', async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(authApi, 'loginApi');
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('should disable submit with spinner while pending, call API, and redirect to from route on success', async () => {
    const user = userEvent.setup();
    let resolveLogin!: (val: Awaited<ReturnType<typeof authApi.loginApi>>) => void;
    const loginSpy = vi.spyOn(authApi, 'loginApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    renderLogin({ pathname: '/login', state: { from: { pathname: '/my-bookings' } } });

    await user.type(screen.getByLabelText(/email/i), 'anas@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(loginSpy).toHaveBeenCalledWith({ email: 'anas@example.com', password: 'Password1' });
    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveLogin({
      user: {
        id: 'u-1',
        name: 'Anas Ali',
        email: 'anas@example.com',
        role: 'user',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      token: 'jwt-123',
    });

    await waitFor(() => expect(screen.getByText('Bookings Target')).toBeInTheDocument());
  });

  it('should show Invalid email or password on 401 server error', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'loginApi').mockRejectedValue(
      new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 401,
        statusText: 'Unauthorized',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
      }),
    );

    renderLogin();
    await user.type(screen.getByLabelText(/email/i), 'anas@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(screen.getByText('Invalid email or password')).toBeInTheDocument(),
    );
  });

  it('should redirect already logged-in users away from /login', () => {
    localStorage.setItem('box_office_token', 'valid-tok');
    localStorage.setItem(
      'box_office_user',
      JSON.stringify({
        id: 'u-1',
        name: 'Anas Ali',
        email: 'anas@example.com',
        role: 'user',
        createdAt: '2026-12-20T10:00:00.000Z',
      }),
    );

    renderLogin();
    expect(screen.getByText('Dashboard Target')).toBeInTheDocument();
  });
});
