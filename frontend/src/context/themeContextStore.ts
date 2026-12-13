import { createContext } from 'react';
import type { ThemePreference } from '../utils/storage';

export type Theme = ThemePreference;

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
