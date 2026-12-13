import axios, { type AxiosAdapter, type AxiosInstance, isAxiosError } from 'axios';
import { clearSession, getToken } from '../utils/storage';

let unauthorizedHandler: (() => void) | null = null;

/**
 * Registers a callback invoked when a protected endpoint returns HTTP 401.
 */
export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export interface ApiClientOptions {
  baseURL?: string;
  adapter?: AxiosAdapter;
}

function isAuthEndpoint(url?: string): boolean {
  if (!url) {
    return false;
  }
  return url.includes('/auth/login') || url.includes('/auth/register');
}

export function createApiClient(options: ApiClientOptions = {}): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL ?? import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
    adapter: options.adapter,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use((config) => {
    const token = getToken();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 401 && !isAuthEndpoint(error.config?.url)) {
        clearSession();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        } else if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.assign('/login');
        }
      }
      return Promise.reject(error);
    },
  );

  return client;
}

export const apiClient = createApiClient();
