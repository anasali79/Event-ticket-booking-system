import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loginApi, registerApi } from '../api/auth';
import { registerUnauthorizedHandler } from '../api/client';
import type { User } from '../types/api';
import { clearSession, getToken, getUser, setToken, setUser } from '../utils/storage';
import { AuthContext, type AuthContextValue } from './authContextStore';

function isTokenExpired(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const parsed = JSON.parse(json) as { exp?: unknown };
    if (typeof parsed.exp === 'number' && Number.isFinite(parsed.exp)) {
      return parsed.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return false;
  }
}

interface StoredAuthState {
  token: string | null;
  user: User | null;
}

function readInitialSession(): StoredAuthState {
  const storedToken = getToken();
  const storedUser = getUser();
  if (!storedToken || !storedUser || isTokenExpired(storedToken)) {
    clearSession();
    return { token: null, user: null };
  }
  return { token: storedToken, user: storedUser };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredAuthState>(readInitialSession);

  const logout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null });
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.history.pushState({}, '', '/login');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    });
    return () => registerUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const data = await loginApi({ email, password });
    setToken(data.token);
    setUser(data.user);
    setSession({ token: data.token, user: data.user });
    return data.user;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<User> => {
      const data = await registerApi({ name, email, password });
      setToken(data.token);
      setUser(data.user);
      setSession({ token: data.token, user: data.user });
      return data.user;
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session.user,
      token: session.token,
      isAuthenticated: Boolean(session.token && session.user),
      isAdmin: session.user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
