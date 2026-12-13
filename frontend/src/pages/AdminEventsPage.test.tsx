import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../api/events';
import { AppLayout } from '../components/layout/AppLayout';
import { ToastProvider } from '../components/ui/Toast';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { AdminRoute } from '../routes/AdminRoute';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import type { Event } from '../types/api';
import { formatDateTime, toLocalInputValue, toUtcIsoFromLocal } from '../utils/datetime';
import { AdminEventsPage } from './AdminEventsPage';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'MUM-201',
    name: 'Prateek Kuhad Silhouettes Tour',
    venue: 'NCPA Jamshed Bhabha, Mumbai',
    category: 'concert',
    dateTime: '2026-12-20T14:00:00.000Z',
    ticketPrice: 1450,
    seatsAvailable: 8,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeAxiosError(status: number, code: string, message: string): AxiosError {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Error',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
    data: { error: { code, message } },
  });
}

function renderAdminShell(
  options: {
    isAdmin?: boolean;
    initialEntry?: string;
    now?: Date;
  } = {},
) {
  const {
    isAdmin = true,
    initialEntry = '/admin/events',
    now = new Date('2026-12-19T05:00:00.000Z'),
  } = options;

  const authValue: AuthContextValue = {
    user: {
      id: isAdmin ? 'admin-1' : 'user-1',
      name: isAdmin ? 'Kavita Rao' : 'Anas Ali',
      email: isAdmin ? 'kavita@boxoffice.in' : 'anas@example.com',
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
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<div>Dashboard Target</div>} />
                <Route path="/my-bookings" element={<div>My Bookings Target</div>} />
                <Route element={<AdminRoute />}>
                  <Route path="/admin/events" element={<AdminEventsPage now={now} />} />
                </Route>
              </Route>
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ToastProvider>,
  );
}

describe('AdminEventsPage', () => {
  const fixedNow = new Date('2026-12-19T05:00:00.000Z');
  const futureLocal = toLocalInputValue('2026-12-26T14:00:00.000Z');

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should block normal users via AdminRoute, hide Manage Events in Navbar, and allow admins', async () => {
    const listSpy = vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);

    const { unmount } = renderAdminShell({ isAdmin: false });
    expect(screen.getByRole('heading', { name: /access restricted/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Events inventory' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Manage Events' })).not.toBeInTheDocument();
    expect(listSpy).not.toHaveBeenCalled();

    unmount();

    renderAdminShell({ isAdmin: true });
    expect(screen.getAllByRole('link', { name: 'Manage Events' }).length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Events inventory' })).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(1);
  });

  it('should render loading skeletons with aria-busy, load inventory table + mobile cards, and pass axe check', async () => {
    let resolveList!: (events: Event[]) => void;
    vi.spyOn(eventsApi, 'listEventsApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        }),
    );

    const { container } = renderAdminShell({ isAdmin: true, now: fixedNow });

    expect(document.title).toBe('Manage events | Box Office');
    expect(screen.getByRole('heading', { name: 'Events inventory' })).toBeInTheDocument();
    expect(screen.getByText('Only upcoming events are listed.')).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const eventOne = makeEvent({
      id: 'evt-1',
      eventCode: 'MUM-201',
      name: 'Prateek Kuhad Silhouettes Tour',
      venue: 'NCPA Jamshed Bhabha, Mumbai',
      category: 'concert',
      ticketPrice: 1450,
      seatsAvailable: 8,
    });
    const eventTwo = makeEvent({
      id: 'evt-2',
      eventCode: 'BLR-088',
      name: 'India Cloud Summit',
      venue: 'NIMHANS Convention Centre, Bengaluru',
      category: 'conference',
      dateTime: '2026-12-22T03:30:00.000Z',
      ticketPrice: 0,
      seatsAvailable: 140,
    });

    resolveList([eventOne, eventTwo]);

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument();
    });

    const table = screen.getByRole('table');
    const formattedOne = formatDateTime(eventOne.dateTime);
    const formattedTwo = formatDateTime(eventTwo.dateTime);
    expect(within(table).getByText('MUM-201')).toBeInTheDocument();
    expect(within(table).getByText('Prateek Kuhad Silhouettes Tour')).toBeInTheDocument();
    expect(within(table).getByText('NCPA Jamshed Bhabha, Mumbai')).toBeInTheDocument();
    expect(within(table).getByText('Concert')).toBeInTheDocument();
    expect(within(table).getByText(formattedOne.dateLabel)).toBeInTheDocument();
    expect(
      within(table).getAllByText(new RegExp(formattedOne.timezoneName)).length,
    ).toBeGreaterThanOrEqual(2);
    expect(within(table).getByText(formattedTwo.dateLabel)).toBeInTheDocument();
    expect(within(table).getByText('₹1,450.00')).toBeInTheDocument();
    expect(within(table).getByText('8')).toBeInTheDocument();
    expect(within(table).getByText('Free')).toBeInTheDocument();
    expect(within(table).getByText('140')).toBeInTheDocument();

    const cardsRegion = screen.getByTestId('admin-events-cards');
    expect(cardsRegion).toBeInTheDocument();
    expect(within(cardsRegion).getByText('MUM-201')).toBeInTheDocument();
    expect(within(cardsRegion).getByText('BLR-088')).toBeInTheDocument();
    expect(container.textContent).not.toContain('·');
    expect(container.textContent).not.toContain('→');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should render error state with Retry and recover on click', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(eventsApi, 'listEventsApi')
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
      .mockResolvedValueOnce([makeEvent()]);

    renderAdminShell({ isAdmin: true });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to load events. Check your connection and retry.',
      );
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('should render empty state with Create event action and support full create, edit, add seats, and delete flows', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValueOnce([]);

    const createdEvent = makeEvent({
      id: 'evt-created',
      eventCode: 'DEL-301',
      name: 'Indie Brass Quartet Evening',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'theatre',
      dateTime: toUtcIsoFromLocal(futureLocal),
      ticketPrice: 950,
      seatsAvailable: 60,
    });
    const editedEvent = { ...createdEvent, ticketPrice: 1100 };
    const seatsAddedEvent = { ...editedEvent, seatsAvailable: 75 };

    const createSpy = vi.spyOn(eventsApi, 'createEventApi').mockResolvedValueOnce(createdEvent);
    const updateSpy = vi.spyOn(eventsApi, 'updateEventApi').mockResolvedValueOnce(editedEvent);
    const addSeatsSpy = vi.spyOn(eventsApi, 'addSeatsApi').mockResolvedValueOnce(seatsAddedEvent);
    const deleteSpy = vi
      .spyOn(eventsApi, 'deleteEventApi')
      .mockRejectedValueOnce(
        makeAxiosError(409, 'EVENT_HAS_BOOKINGS', 'Cannot delete event with existing bookings'),
      )
      .mockResolvedValueOnce(undefined);

    renderAdminShell({ isAdmin: true, now: fixedNow });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'No upcoming events exist yet.' }),
      ).toBeInTheDocument();
    });

    const emptyRegion = screen.getByRole('heading', {
      name: 'No upcoming events exist yet.',
    }).parentElement!;
    await user.click(within(emptyRegion).getByRole('button', { name: 'Create event' }));

    const createDialog = screen.getByRole('dialog', { name: 'Create event' });
    await user.type(within(createDialog).getByLabelText(/event code/i), 'del-301');
    await user.type(
      within(createDialog).getByLabelText(/event name/i),
      'Indie Brass Quartet Evening',
    );
    await user.type(within(createDialog).getByLabelText(/venue/i), 'Kamani Auditorium, New Delhi');
    await user.selectOptions(within(createDialog).getByLabelText(/category/i), 'theatre');
    await user.type(within(createDialog).getByLabelText(/date and time/i), futureLocal);
    await user.type(within(createDialog).getByLabelText(/ticket price/i), '950');
    await user.type(within(createDialog).getByLabelText(/seats available/i), '60');
    await user.click(within(createDialog).getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      expect(screen.getByRole('table')).toBeInTheDocument();
    });
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(within(screen.getByRole('table')).getByText('DEL-301')).toBeInTheDocument();

    // Edit row (only price changed)
    const table = screen.getByRole('table');
    await user.click(within(table).getByRole('button', { name: 'Edit' }));
    const editDialog = screen.getByRole('dialog', { name: 'Edit event' });
    const priceInput = within(editDialog).getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, '1100');
    await user.click(within(editDialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(within(screen.getByRole('table')).getByText('₹1,100.00')).toBeInTheDocument();
    });
    expect(updateSpy).toHaveBeenCalledWith('evt-created', { ticketPrice: 1100 });

    // Add seats
    await user.click(within(screen.getByRole('table')).getByRole('button', { name: 'Add seats' }));
    const seatsDialog = screen.getByRole('dialog', { name: 'Add seats' });
    await user.type(within(seatsDialog).getByLabelText(/seats to add/i), '15');
    await user.click(within(seatsDialog).getByRole('button', { name: 'Add seats' }));

    await waitFor(() => {
      expect(within(screen.getByRole('table')).getByText('75')).toBeInTheDocument();
    });
    expect(addSeatsSpy).toHaveBeenCalledWith('evt-created', 15);

    // Delete 409 conflict keeps row
    await user.click(within(screen.getByRole('table')).getByRole('button', { name: 'Delete event' }));
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete event' });
    await user.click(within(deleteDialog).getByRole('button', { name: 'Delete event' }));

    await waitFor(() => {
      expect(within(deleteDialog).getByRole('alert')).toHaveTextContent(
        'This event cannot be deleted because bookings already exist.',
      );
    });
    expect(within(screen.getByRole('table')).getByText('DEL-301')).toBeInTheDocument();

    // Retry delete succeeds and removes row back to empty state
    await user.click(within(deleteDialog).getByRole('button', { name: 'Delete event' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'No upcoming events exist yet.' }),
      ).toBeInTheDocument();
    });
    expect(deleteSpy).toHaveBeenCalledTimes(2);
  });
});
