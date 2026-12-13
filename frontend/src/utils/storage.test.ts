import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../types/api';
import {
  clearSession,
  getTheme,
  getToken,
  getUser,
  setTheme,
  setToken,
  setUser,
} from './storage';

const sampleUser: User = {
  id: 'u-1',
  name: 'Anas Ali',
  email: 'anas@example.com',
  role: 'user',
  createdAt: '2026-12-20T10:00:00.000Z',
};

describe('storage utilities', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should store, retrieve, and clear token and user session safely', () => {
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();

    setToken('jwt-token-123');
    setUser(sampleUser);

    expect(getToken()).toBe('jwt-token-123');
    expect(getUser()).toEqual(sampleUser);

    clearSession();

    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
  });

  it('should return null when stored user JSON is malformed', () => {
    localStorage.setItem('box_office_user', '{invalid-json');
    expect(getUser()).toBeNull();
  });

  it('should never throw when localStorage throws SecurityError or QuotaExceededError', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Blocked');
    });

    expect(() => setToken('abc')).not.toThrow();
    expect(() => setUser(sampleUser)).not.toThrow();
    expect(() => clearSession()).not.toThrow();
    expect(() => setTheme('dark')).not.toThrow();
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
    expect(getTheme()).toBeNull();
  });

  it('should store and retrieve valid theme preferences and reject invalid values', () => {
    expect(getTheme()).toBeNull();

    setTheme('dark');
    expect(getTheme()).toBe('dark');

    setTheme('light');
    expect(getTheme()).toBe('light');

    localStorage.setItem('box_office_theme', 'sepia');
    expect(getTheme()).toBeNull();
  });
});
