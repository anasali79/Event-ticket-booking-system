import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { useAuth } from '../hooks/useAuth';
import * as authApi from '../api/auth';
import { clearSession, getToken, setToken, setUser } from '../utils/storage';

function makeJwt(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'u-1', role: 'user', exp: expSeconds }));
  return `${header}.${payload}.sig`;
}

function ProbeConsumer() {
  const { user, isAuthenticated, isAdmin, login, register, logout } = useAuth();
  return (
    <div>
      <div data-testid="status">{isAuthenticated ? 'auth' : 'guest'}</div>
      <div data-testid="admin">{isAdmin ? 'admin' : 'not-admin'}</div>
      <div data-testid="email">{user?.email ?? 'none'}</div>
      <button onClick={() => void login('anas@example.com', 'Password1')}>Login</button>
      <button onClick={() => void register('Anas Ali', 'anas@example.com', 'Password1')}>Register</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

describe('AuthContext and useAuth', () => {
  beforeEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('should rehydrate valid non-expired session and compute isAdmin correctly', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setToken(makeJwt(futureExp));
    setUser({
      id: 'admin-1',
      name: 'Site Admin',
      email: 'admin@example.com',
      role: 'admin',
      createdAt: '2026-12-20T09:00:00.000Z',
    });

    render(
      <AuthProvider>
        <ProbeConsumer />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('auth');
    expect(screen.getByTestId('admin')).toHaveTextContent('admin');
    expect(screen.getByTestId('email')).toHaveTextContent('admin@example.com');
  });

  it('should auto-logout and clear storage when stored token is expired', () => {
    const expiredExp = Math.floor(Date.now() / 1000) - 60;
    setToken(makeJwt(expiredExp));
    setUser({
      id: 'u-1',
      name: 'Old User',
      email: 'old@example.com',
      role: 'user',
      createdAt: '2026-12-20T09:00:00.000Z',
    });

    render(
      <AuthProvider>
        <ProbeConsumer />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('guest');
    expect(screen.getByTestId('email')).toHaveTextContent('none');
    expect(getToken()).toBeNull();
  });

  it('should login, register, and logout updating state and storage', async () => {
    const user = userEvent.setup();
    const validToken = makeJwt(Math.floor(Date.now() / 1000) + 3600);
    vi.spyOn(authApi, 'loginApi').mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Anas Ali',
        email: 'anas@example.com',
        role: 'user',
        createdAt: '2026-12-20T09:00:00.000Z',
      },
      token: validToken,
    });
    vi.spyOn(authApi, 'registerApi').mockResolvedValue({
      user: {
        id: 'u-2',
        name: 'Anas Ali',
        email: 'new@example.com',
        role: 'user',
        createdAt: '2026-12-20T09:00:00.000Z',
      },
      token: validToken,
    });

    render(
      <AuthProvider>
        <ProbeConsumer />
      </AuthProvider>,
    );

    await user.click(screen.getByText('Login'));
    await waitFor(() => expect(screen.getByTestId('email')).toHaveTextContent('anas@example.com'));
    expect(getToken()).toBe(validToken);

    await user.click(screen.getByText('Logout'));
    expect(screen.getByTestId('status')).toHaveTextContent('guest');
    expect(getToken()).toBeNull();

    await user.click(screen.getByText('Register'));
    await waitFor(() => expect(screen.getByTestId('email')).toHaveTextContent('new@example.com'));
  });
});
