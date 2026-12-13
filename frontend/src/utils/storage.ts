import type { User } from '../types/api';

const TOKEN_KEY = 'box_office_token';
const USER_KEY = 'box_office_user';
const THEME_KEY = 'box_office_theme';

export type ThemePreference = 'light' | 'dark';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore storage errors when browser privacy settings block localStorage.
  }
}

export function getUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'id' in parsed &&
      'email' in parsed &&
      'role' in parsed
    ) {
      return parsed as User;
    }
    return null;
  } catch {
    return null;
  }
}

export function setUser(user: User): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors when browser privacy settings block localStorage.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors when browser privacy settings block localStorage.
  }
}

/**
 * Reads the persisted theme preference (`'light' | 'dark'`), returning `null` if unset,
 * invalid, or blocked by browser privacy settings.
 */
export function getTheme(): ThemePreference | null {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === 'light' || raw === 'dark' ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Persists the selected theme preference safely without throwing if storage is unavailable.
 */
export function setTheme(theme: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors when browser privacy settings block localStorage.
  }
}
