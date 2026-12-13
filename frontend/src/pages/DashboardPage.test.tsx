import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../api/events';
import { ToastProvider } from '../components/ui/Toast';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import type { Event } from '../types/api';
import { DashboardPage } from './DashboardPage';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'MUM-201',
    name: 'Prateek Kuhad Silhouettes Tour',
    venue: 'NCPA Jamshed Bhabha, Mumbai',
    category: 'concert',
    dateTime: '2026-12-20T14:00:00.000Z',
    ticketPrice: 1450,
    seatsAvailable: 12,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderDashboard(initialEntry = '/', now = new Date('2026-12-19T05:00:00.000Z'), isAdmin = false) {
  const authValue: AuthContextValue = {
    user: {
      id: 'u-1',
      name: 'Anas Ali',
      email: 'anas@example.com',
      role: isAdmin ? 'admin' : 'user',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    token: 'tok-1',
    isAuthenticated: true,
    isAdmin,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  };

  return render(
    <ToastProvider>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/" element={<DashboardPage now={now} />} />
            <Route path="/my-bookings" element={<div>My Bookings Target</div>} />
            <Route path="/admin/events" element={<div>Admin Events Target</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ToastProvider>,
  );
}

describe('DashboardPage', () => {
  const fixedNow = new Date('2026-12-19T05:00:00.000Z');

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should show loading skeletons with aria-busy, load events via listEventsApi, show result count, and pass axe audit', async () => {
    let resolveList!: (events: Event[]) => void;
    const listSpy = vi.spyOn(eventsApi, 'listEventsApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        }),
    );

    const { container } = renderDashboard('/', fixedNow);

    expect(document.title).toBe('Events | Box Office');
    expect(screen.getByLabelText(/event name/i)).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    resolveList([
      makeEvent({ id: 'evt-1', name: 'Prateek Kuhad Silhouettes Tour' }),
      makeEvent({
        id: 'evt-2',
        eventCode: 'BLR-102',
        name: 'Bengaluru Open Comedy Showcase',
        venue: 'Good Shepherd Auditorium, Bengaluru',
        category: 'theatre',
        dateTime: '2026-12-21T13:30:00.000Z',
      }),
    ]);

    await waitFor(() => {
      expect(screen.getByText('2 events')).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Prateek Kuhad Silhouettes Tour' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bengaluru Open Comedy Showcase' })).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should restore filters from URL query string and call searchEventsApi with non-empty params only', async () => {
    const searchSpy = vi
      .spyOn(eventsApi, 'searchEventsApi')
      .mockResolvedValue([makeEvent({ id: 'evt-1', name: 'NCPA Jazz Collective' })]);
    const listSpy = vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);

    renderDashboard('/?category=concert&venue=Mumbai', fixedNow);

    await waitFor(() => {
      expect(screen.getByText('1 event')).toBeInTheDocument();
    });
    expect(listSpy).not.toHaveBeenCalled();
    expect(searchSpy).toHaveBeenCalledWith({ category: 'concert', venue: 'Mumbai' });
    expect(screen.getByLabelText(/category/i)).toHaveValue('concert');
    expect(screen.getByLabelText(/venue/i)).toHaveValue('Mumbai');
  });

  it('should ignore stale responses so only the latest search request wins', async () => {
    const user = userEvent.setup();

    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([
      makeEvent({ id: 'evt-init', name: 'Initial Event Listing' }),
    ]);

    let resolveFirst!: (events: Event[]) => void;
    let resolveSecond!: (events: Event[]) => void;
    const searchSpy = vi
      .spyOn(eventsApi, 'searchEventsApi')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    renderDashboard('/', fixedNow);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Initial Event Listing' })).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.selectOptions(screen.getByLabelText(/category/i), 'theatre');
    expect(searchSpy).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecond([makeEvent({ id: 'evt-new', name: 'Latest Theatre Listing', category: 'theatre' })]);
      await Promise.resolve();
    });
    expect(screen.getByRole('heading', { name: 'Latest Theatre Listing' })).toBeInTheDocument();

    await act(async () => {
      resolveFirst([makeEvent({ id: 'evt-old', name: 'Stale Concert Listing', category: 'concert' })]);
      await Promise.resolve();
    });
    expect(screen.queryByRole('heading', { name: 'Stale Concert Listing' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Latest Theatre Listing' })).toBeInTheDocument();
  });

  it('should show error state with Retry button and refetch when Retry is clicked', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(eventsApi, 'listEventsApi')
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
      .mockResolvedValueOnce([makeEvent({ id: 'evt-1', name: 'Recovered Concert' })]);

    renderDashboard('/', fixedNow);

    await waitFor(() => {
      expect(
        screen.getByText('Unable to load events. Check your connection and retry.'),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Recovered Concert' })).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('should show filtered empty state with Clear filters and unfiltered empty state', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'searchEventsApi').mockResolvedValue([]);
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);

    renderDashboard('/?name=Nonexistent', fixedNow);

    const emptyTitle = await screen.findByRole('heading', { name: 'No events match these filters.' });
    await user.click(within(emptyTitle.parentElement!).getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => {
      expect(screen.getByText('No upcoming events are listed right now.')).toBeInTheDocument();
    });
  });

  it('should handle API validation error gracefully on fetch', async () => {
    vi.spyOn(eventsApi, 'listEventsApi').mockRejectedValueOnce(
      new AxiosError('Server Error', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status: 500,
        statusText: 'Internal Server Error',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'INTERNAL_ERROR', message: 'Server error' } },
      }),
    );

    renderDashboard('/', fixedNow);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });
  });

  it('should block searchEventsApi and show inline validation alert when URL has invalid filter combinations', () => {
    const searchSpy = vi.spyOn(eventsApi, 'searchEventsApi');
    const listSpy = vi.spyOn(eventsApi, 'listEventsApi');

    renderDashboard('/?minPrice=500&maxPrice=100', fixedNow);

    expect(screen.getByRole('alert')).toHaveTextContent(/minimum price/i);
    expect(searchSpy).not.toHaveBeenCalled();
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('should open booking modal, book tickets, decrement ticket seat count without reload, and restore focus on close', async () => {
    const user = userEvent.setup();
    const listSpy = vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([
      makeEvent({
        id: 'evt-1',
        name: 'Prateek Kuhad Silhouettes Tour',
        ticketPrice: 1450,
        seatsAvailable: 12,
      }),
    ]);
    const bookSpy = vi.spyOn(eventsApi, 'bookEventApi').mockResolvedValue({
      id: 'bk-101',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 3,
      pricePerTicket: 1450,
      totalPrice: 4350,
      bookedAt: '2026-12-19T06:00:00.000Z',
      status: 'confirmed',
    });

    renderDashboard('/', fixedNow);

    const bookButton = await screen.findByRole('button', { name: 'Book tickets' });
    await user.click(bookButton);

    expect(screen.getByRole('dialog', { name: 'Book tickets' })).toBeInTheDocument();

    const increaseBtn = screen.getByRole('button', { name: /increase/i });
    await user.click(increaseBtn);
    await user.click(increaseBtn);

    const modalDialog = screen.getByRole('dialog', { name: 'Book tickets' });
    await user.click(within(modalDialog).getByRole('button', { name: 'Book tickets' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Tickets booked' })).toBeInTheDocument();
    });
    expect(bookSpy).toHaveBeenCalledWith('evt-1', 3);
    expect(listSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Done' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('9 seats left')).toBeInTheDocument();
    expect(screen.getByText('Only 9 left')).toBeInTheDocument();
    expect(bookButton).toHaveFocus();
  });

  it('should refresh events and flip ticket card to Event started after 409 EVENT_ALREADY_STARTED', async () => {
    const user = userEvent.setup();
    const upcomingEvent = makeEvent({
      id: 'evt-1',
      name: 'Prateek Kuhad Silhouettes Tour',
      dateTime: '2026-12-20T14:00:00.000Z',
      seatsAvailable: 10,
    });
    const startedEvent = makeEvent({
      id: 'evt-1',
      name: 'Prateek Kuhad Silhouettes Tour',
      dateTime: '2026-12-19T04:00:00.000Z',
      seatsAvailable: 10,
    });

    const listSpy = vi
      .spyOn(eventsApi, 'listEventsApi')
      .mockResolvedValueOnce([upcomingEvent])
      .mockResolvedValueOnce([startedEvent]);

    vi.spyOn(eventsApi, 'bookEventApi').mockRejectedValueOnce(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          error: {
            code: 'EVENT_ALREADY_STARTED',
            message: 'Cannot book tickets for an event that has already started',
          },
        },
      }),
    );

    renderDashboard('/', fixedNow);

    const bookBtn = await screen.findByRole('button', { name: 'Book tickets' });
    await user.click(bookBtn);

    const modalDialog = screen.getByRole('dialog', { name: 'Book tickets' });
    await user.click(within(modalDialog).getByRole('button', { name: 'Book tickets' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This event has already started and can no longer be booked.',
      );
    });
    expect(listSpy).toHaveBeenCalledTimes(2);

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });
});
