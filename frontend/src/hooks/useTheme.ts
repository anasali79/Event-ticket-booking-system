import { useCallback, useContext, useMemo, useState } from 'react';
import { ThemeContext, type Theme, type ThemeContextValue } from '../context/themeContextStore';

/**
 * Returns the active theme state and toggle controls, falling back cleanly when
 * components such as `Navbar` are rendered standalone without `ThemeProvider`.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const [fallbackTheme, setFallbackTheme] = useState<Theme>('light');

  const toggleFallback = useCallback(() => {
    setFallbackTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const fallbackValue = useMemo<ThemeContextValue>(
    () => ({
      theme: fallbackTheme,
      setTheme: setFallbackTheme,
      toggleTheme: toggleFallback,
    }),
    [fallbackTheme, toggleFallback],
  );

  return ctx ?? fallbackValue;
}
