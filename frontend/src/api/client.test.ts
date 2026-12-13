import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import {
  createApiClient,
  registerUnauthorizedHandler,
  resolveApiBaseUrl,
  resolveApiOrigin,
} from './client';
import { clearSession, getToken, getUser, setToken, setUser } from '../utils/storage';
import { loginApi, registerApi } from './auth';
import {
  addSeatsApi,
  bookEventApi,
  createEventApi,
  deleteEventApi,
  listEventsApi,
  searchEventsApi,
  updateEventApi,
  uploadEventImageApi,
} from './events';
import { cancelBookingApi, listMyBookingsApi } from './bookings';

describe('API client interceptors and endpoint modules', () => {
  beforeEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('should attach Bearer token from storage on outgoing requests', async () => {
    setToken('my-jwt-token');
    let capturedAuth: string | undefined;

    const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedAuth = config.headers.get('Authorization') as string | undefined;
      return {
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
        data: { data: [] },
      };
    };

    const client = createApiClient({ adapter });
    await client.get('/events');

    expect(capturedAuth).toBe('Bearer my-jwt-token');
  });

  it('should clear stored session and invoke unauthorized handler on 401 from protected endpoints', async () => {
    setToken('stale-jwt');
    setUser({
      id: 'u-1',
      name: 'Anas',
      email: 'anas@example.com',
      role: 'user',
      createdAt: '2026-12-20T10:00:00.000Z',
    });

    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    const adapter: AxiosAdapter = async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: {
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
          data: { error: { code: 'UNAUTHORIZED', message: 'Expired' } },
        },
      };
    };

    const client = createApiClient({ adapter });
    await expect(client.get('/bookings/me')).rejects.toBeDefined();

    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('should NOT trigger session-expired redirect when 401 comes from /auth/login', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    const adapter: AxiosAdapter = async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: {
          status: 401,
          statusText: 'Unauthorized',
          headers: new AxiosHeaders(),
          config,
          data: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } },
        },
      };
    };

    const client = createApiClient({ adapter });
    await expect(client.post('/auth/login', { email: 'a@b.com', password: 'wrong' })).rejects.toBeDefined();

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('should expose typed functions for auth, events, and bookings endpoints', async () => {
    const calls: Array<{ method?: string; url?: string; data?: unknown; params?: unknown }> = [];
    const mockClient = {
      post: vi.fn(async (url: string, data?: unknown) => {
        calls.push({ method: 'POST', url, data });
        return { data: { data: {} } };
      }),
      get: vi.fn(async (url: string, config?: { params?: unknown }) => {
        calls.push({ method: 'GET', url, params: config?.params });
        return { data: { data: [] } };
      }),
      put: vi.fn(async (url: string, data?: unknown) => {
        calls.push({ method: 'PUT', url, data });
        return { data: { data: {} } };
      }),
      delete: vi.fn(async (url: string) => {
        calls.push({ method: 'DELETE', url });
        return { status: 204 };
      }),
    };

    await registerApi({ name: 'Anas', email: 'a@b.com', password: 'Password1' }, mockClient as never);
    await loginApi({ email: 'a@b.com', password: 'Password1' }, mockClient as never);
    await listEventsApi(mockClient as never);
    await searchEventsApi({ name: 'Jazz', category: 'concert' }, mockClient as never);
    await createEventApi(
      {
        eventCode: 'MUM-01',
        name: 'Jazz Night',
        venue: 'NCPA',
        category: 'concert',
        dateTime: '2026-12-25T14:00:00.000Z',
        ticketPrice: 1200,
        seatsAvailable: 50,
      },
      mockClient as never,
    );
    await updateEventApi('evt-1', { venue: 'Prithvi' }, mockClient as never);
    await deleteEventApi('evt-1', mockClient as never);
    await addSeatsApi('evt-1', 25, mockClient as never);
    await bookEventApi('evt-1', 2, mockClient as never);
    await listMyBookingsApi(mockClient as never);
    await cancelBookingApi('bkg-1', mockClient as never);

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST /auth/register',
      'POST /auth/login',
      'GET /events',
      'GET /events/search',
      'POST /events',
      'PUT /events/evt-1',
      'DELETE /events/evt-1',
      'POST /events/evt-1/add-seats',
      'POST /events/evt-1/book',
      'GET /bookings/me',
      'POST /bookings/bkg-1/cancel',
    ]);
  });

  it('should normalize VITE_API_URL by appending /api when missing and trimming trailing slashes', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('http://localhost:5000/api');
    expect(resolveApiBaseUrl('   ')).toBe('http://localhost:5000/api');
    expect(resolveApiBaseUrl('https://event-ticket-booking-system-tg8f.onrender.com')).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api',
    );
    expect(resolveApiBaseUrl('https://event-ticket-booking-system-tg8f.onrender.com/')).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api',
    );
    expect(resolveApiBaseUrl('https://event-ticket-booking-system-tg8f.onrender.com/api/')).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api',
    );
    expect(resolveApiBaseUrl('/api')).toBe('/api');

    const client = createApiClient({
      baseURL: 'https://event-ticket-booking-system-tg8f.onrender.com',
    });
    expect(client.defaults.baseURL).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api',
    );
    expect(resolveApiOrigin('https://event-ticket-booking-system-tg8f.onrender.com/api')).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com',
    );
    expect(resolveApiOrigin('/api')).toBe('');
  });

  it('should send FormData and clear default JSON Content-Type header in uploadEventImageApi', async () => {
    let capturedData: unknown;
    let capturedContentType: unknown;

    const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      capturedData = config.data;
      capturedContentType = config.headers.get('Content-Type');
      return {
        status: 201,
        statusText: 'Created',
        headers: new AxiosHeaders(),
        config,
        data: {
          data: {
            id: 'img-1',
            imageUrl: '/api/events/images/img-1',
            contentType: 'image/png',
            sizeBytes: 12,
          },
        },
      };
    };

    const client = createApiClient({ adapter });
    const file = new File(['hello'], 'poster.png', { type: 'image/png' });
    const uploaded = await uploadEventImageApi(file, client);

    expect(capturedData).toBeInstanceOf(FormData);
    expect(capturedContentType).toBe('multipart/form-data');
    expect(uploaded.imageUrl).toBe('/api/events/images/img-1');
  });
});
