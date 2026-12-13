import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getTheme, setTheme as persistTheme } from '../utils/storage';
import { ThemeContext, type Theme, type ThemeContextValue } from './themeContextStore';

function resolveInitialTheme(): Theme {
  const stored = getTheme();
  if (stored) {
    return stored;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

/**
 * Provides light/dark theme state synchronized with `document.documentElement.dataset.theme`
 * and persistent browser storage.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(resolveInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((nextTheme: Theme) => {
    persistTheme(nextTheme);
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
    persistTheme(nextTheme);
    setThemeState(nextTheme);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
