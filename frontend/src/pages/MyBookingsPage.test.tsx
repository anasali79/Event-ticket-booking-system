import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as bookingsApi from '../api/bookings';
import { ToastProvider } from '../components/ui/Toast';
import type { Booking, BookingWithEvent } from '../types/api';
import { formatDateTime } from '../utils/datetime';
import { MyBookingsPage } from './MyBookingsPage';

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-1',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    pricePerTicket: 1450,
    totalPrice: 2900,
    bookedAt: '2026-12-15T10:00:00.000Z',
    status: 'confirmed',
    canCancel: true,
    event: {
      id: 'evt-1',
      eventCode: 'MUM-201',
      name: 'Prateek Kuhad Silhouettes Tour',
      venue: 'NCPA Jamshed Bhabha, Mumbai',
      dateTime: '2026-12-22T14:00:00.000Z',
    },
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

function renderMyBookings(now = new Date('2026-12-19T10:00:00.000Z')) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/my-bookings']}>
        <Routes>
          <Route path="/my-bookings" element={<MyBookingsPage now={now} />} />
          <Route path="/events" element={<div>Events Dashboard Target</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('MyBookingsPage', () => {
  const fixedNow = new Date('2026-12-19T10:00:00.000Z');

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should show loading skeletons with aria-busy, render bookings newest first with counts, and pass axe audit', async () => {
    let resolveList!: (bookings: BookingWithEvent[]) => void;
    const listSpy = vi.spyOn(bookingsApi, 'listMyBookingsApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        }),
    );

    const { container } = renderMyBookings(fixedNow);

    expect(document.title).toBe('My bookings | Box Office');
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const olderConfirmed = makeBooking({
      id: 'bk-old',
      bookedAt: '2026-12-10T08:00:00.000Z',
      status: 'confirmed',
      canCancel: true,
      event: {
        id: 'evt-old',
        eventCode: 'BLR-088',
        name: 'India Cloud Summit',
        venue: 'NIMHANS Convention, Bengaluru',
        dateTime: '2026-12-25T04:00:00.000Z',
      },
    });
    const newestConfirmed = makeBooking({
      id: 'bk-new',
      bookedAt: '2026-12-18T12:00:00.000Z',
      status: 'confirmed',
      canCancel: true,
      event: {
        id: 'evt-new',
        eventCode: 'MUM-201',
        name: 'Prateek Kuhad Silhouettes Tour',
        venue: 'NCPA Jamshed Bhabha, Mumbai',
        dateTime: '2026-12-22T14:00:00.000Z',
      },
    });
    const middleCancelled = makeBooking({
      id: 'bk-mid',
      bookedAt: '2026-12-14T09:00:00.000Z',
      status: 'cancelled',
      canCancel: false,
      cancelledAt: '2026-12-15T11:00:00.000Z',
      event: {
        id: 'evt-mid',
        eventCode: 'DEL-104',
        name: 'Indie Brass Quartet Evening',
        venue: 'Kamani Auditorium, New Delhi',
        dateTime: '2026-12-23T13:00:00.000Z',
      },
    });

    resolveList([olderConfirmed, middleCancelled, newestConfirmed]);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'All (3)' })).toBeInTheDocument();
    });

    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Confirmed (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelled (1)' })).toBeInTheDocument();

    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(3);
    expect(within(articles[0]!).getByRole('heading')).toHaveTextContent(
      'Prateek Kuhad Silhouettes Tour',
    );
    expect(within(articles[1]!).getByRole('heading')).toHaveTextContent(
      'Indie Brass Quartet Evening',
    );
    expect(within(articles[2]!).getByRole('heading')).toHaveTextContent('India Cloud Summit');

    expect(container.textContent).not.toContain('·');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should filter bookings by All, Confirmed, and Cancelled chips and display filtered empty state', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([
      makeBooking({
        id: 'bk-1',
        status: 'confirmed',
        canCancel: true,
        event: {
          id: 'evt-1',
          eventCode: 'MUM-201',
          name: 'NCPA Jazz Collective',
          venue: 'NCPA, Mumbai',
          dateTime: '2026-12-22T14:00:00.000Z',
        },
      }),
    ]);

    renderMyBookings(fixedNow);

    await screen.findByRole('heading', { name: 'NCPA Jazz Collective' });

    const allChip = screen.getByRole('button', { name: 'All (1)' });
    const confirmedChip = screen.getByRole('button', { name: 'Confirmed (1)' });
    const cancelledChip = screen.getByRole('button', { name: 'Cancelled (0)' });

    expect(allChip).toHaveAttribute('aria-pressed', 'true');

    await user.click(confirmedChip);
    expect(confirmedChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'NCPA Jazz Collective' })).toBeInTheDocument();

    await user.click(cancelledChip);
    expect(cancelledChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('heading', { name: 'NCPA Jazz Collective' })).not.toBeInTheDocument();
    expect(screen.getByText('No cancelled bookings.')).toBeInTheDocument();

    await user.click(allChip);
    expect(screen.getByRole('heading', { name: 'NCPA Jazz Collective' })).toBeInTheDocument();
  });

  it('should show No confirmed bookings when only cancelled bookings exist and Confirmed chip is selected', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([
      makeBooking({
        id: 'bk-cancelled',
        status: 'cancelled',
        canCancel: false,
        cancelledAt: '2026-12-16T09:00:00.000Z',
        event: {
          id: 'evt-1',
          eventCode: 'DEL-104',
          name: 'Indie Brass Quartet Evening',
          venue: 'Kamani Auditorium, New Delhi',
          dateTime: '2026-12-22T14:00:00.000Z',
        },
      }),
    ]);

    renderMyBookings(fixedNow);

    await screen.findByRole('heading', { name: 'Indie Brass Quartet Evening' });

    await user.click(screen.getByRole('button', { name: 'Confirmed (0)' }));
    expect(screen.getByText('No confirmed bookings.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all bookings' }));
    expect(screen.getByRole('heading', { name: 'Indie Brass Quartet Evening' })).toBeInTheDocument();
  });

  it('should show empty state with Browse events link when user has no bookings and pass axe audit', async () => {
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([]);

    const { container } = renderMyBookings(fixedNow);

    await waitFor(() => {
      expect(screen.getByText('You have no bookings yet.')).toBeInTheDocument();
    });

    const browseLink = screen.getByRole('link', { name: 'Browse events' });
    expect(browseLink).toHaveAttribute('href', '/events');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should show error alert and Retry button when fetching bookings fails and recover on retry', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(bookingsApi, 'listMyBookingsApi')
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
      .mockResolvedValueOnce([
        makeBooking({
          id: 'bk-recovered',
          event: {
            id: 'evt-1',
            eventCode: 'HYD-301',
            name: 'Hyderabad Acoustic Session',
            venue: 'Shilpakala Vedika, Hyderabad',
            dateTime: '2026-12-24T13:00:00.000Z',
          },
        }),
      ]);

    renderMyBookings(fixedNow);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the server. Check your connection and try again.',
      );
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Hyderabad Acoustic Session' }),
      ).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('should open CancelBookingModal, cancel booking once, update card in place without reload, update counts, and fire toast', async () => {
    const user = userEvent.setup();
    const booking1 = makeBooking({
      id: 'bk-1',
      bookedAt: '2026-12-18T10:00:00.000Z',
      tickets: 2,
      status: 'confirmed',
      canCancel: true,
    });
    const booking2 = makeBooking({
      id: 'bk-2',
      bookedAt: '2026-12-16T10:00:00.000Z',
      tickets: 1,
      status: 'confirmed',
      canCancel: true,
      event: {
        id: 'evt-2',
        eventCode: 'PUN-402',
        name: 'Pune Classical Recital',
        venue: 'Bal Gandharva Rang Mandir, Pune',
        dateTime: '2026-12-26T13:00:00.000Z',
      },
    });

    const listSpy = vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([booking1, booking2]);

    let resolveCancel!: (updated: Booking) => void;
    const cancelSpy = vi.spyOn(bookingsApi, 'cancelBookingApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCancel = resolve;
        }),
    );

    renderMyBookings(fixedNow);

    await screen.findByRole('heading', { name: booking1.event.name });

    const articles = screen.getAllByRole('article');
    await user.click(within(articles[0]!).getByRole('button', { name: 'Cancel booking' }));

    const dialog = screen.getByRole('dialog', { name: 'Cancel booking' });
    expect(within(dialog).getByText(booking1.event.name)).toBeInTheDocument();
    expect(within(dialog).getByText(/2 tickets/i)).toBeInTheDocument();
    expect(within(dialog).getByText('This cannot be undone.')).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', { name: 'Yes, cancel' });
    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(cancelSpy).toHaveBeenCalledWith('bk-1');
    expect(confirmBtn).toBeDisabled();

    const cancelledAt = '2026-12-19T10:05:00.000Z';
    resolveCancel({
      id: 'bk-1',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 2,
      pricePerTicket: 1450,
      totalPrice: 2900,
      bookedAt: booking1.bookedAt,
      status: 'cancelled',
      cancelledAt,
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Booking cancelled');

    expect(screen.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmed (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelled (1)' })).toBeInTheDocument();

    const updatedArticles = screen.getAllByRole('article');
    expect(within(updatedArticles[0]!).getByText('Cancelled')).toBeInTheDocument();
    expect(within(updatedArticles[0]!).getByText('Void')).toBeInTheDocument();
    expect(
      within(updatedArticles[0]!).getByText(
        formatDateTime(cancelledAt).fullLabel.replace(/\s+/g, ' '),
      ),
    ).toBeInTheDocument();
    expect(
      within(updatedArticles[0]!).queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument();
    expect(
      within(updatedArticles[1]!).getByRole('button', { name: 'Cancel booking' }),
    ).toBeEnabled();
  });

  it('should show error message and refresh bookings list on 409 BOOKING_ALREADY_CANCELLED', async () => {
    const user = userEvent.setup();
    const initial = makeBooking({ id: 'bk-1', status: 'confirmed', canCancel: true });
    const refreshed = makeBooking({
      id: 'bk-1',
      status: 'cancelled',
      canCancel: false,
      cancelledAt: '2026-12-19T09:00:00.000Z',
    });

    const listSpy = vi
      .spyOn(bookingsApi, 'listMyBookingsApi')
      .mockResolvedValueOnce([initial])
      .mockResolvedValueOnce([refreshed]);

    vi.spyOn(bookingsApi, 'cancelBookingApi').mockRejectedValueOnce(
      makeAxiosError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled'),
    );

    renderMyBookings(fixedNow);

    const cancelBtn = await screen.findByRole('button', { name: 'Cancel booking' });
    await user.click(cancelBtn);
    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This booking has already been cancelled.',
      );
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(screen.getByText('Void')).toBeInTheDocument();
    });
  });

  it('should show backend error message and refresh bookings list on 409 EVENT_ALREADY_STARTED', async () => {
    const user = userEvent.setup();
    const initial = makeBooking({ id: 'bk-1', status: 'confirmed', canCancel: true });
    const refreshed = makeBooking({
      id: 'bk-1',
      status: 'confirmed',
      canCancel: false,
      event: {
        ...initial.event,
        dateTime: '2026-12-19T09:30:00.000Z',
      },
    });

    const listSpy = vi
      .spyOn(bookingsApi, 'listMyBookingsApi')
      .mockResolvedValueOnce([initial])
      .mockResolvedValueOnce([refreshed]);

    vi.spyOn(bookingsApi, 'cancelBookingApi').mockRejectedValueOnce(
      makeAxiosError(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot cancel booking after the event has started',
      ),
    );

    renderMyBookings(fixedNow);

    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot cancel booking after the event has started',
      );
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(screen.getByText('Event started')).toBeInTheDocument();
    });
  });

  it('should show friendly getErrorMessage copy on 403, 404, and network errors without hiding bookings', async () => {
    const user = userEvent.setup();
    const booking = makeBooking({ id: 'bk-1', status: 'confirmed', canCancel: true });
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([booking]);

    const cancelSpy = vi
      .spyOn(bookingsApi, 'cancelBookingApi')
      .mockRejectedValueOnce(
        makeAxiosError(403, 'NOT_BOOKING_OWNER', 'You are not authorized to cancel this booking'),
      )
      .mockRejectedValueOnce(makeAxiosError(404, 'BOOKING_NOT_FOUND', 'Booking not found'))
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'));

    renderMyBookings(fixedNow);

    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));

    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'You can only cancel bookings created by your account.',
      );
    });

    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('This booking could not be found.');
    });

    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the server. Check your connection and try again.',
      );
    });

    expect(cancelSpy).toHaveBeenCalledTimes(3);
  });

  it('should hide Cancel booking button and show Event started when deterministic now is past event dateTime', async () => {
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([
      makeBooking({
        id: 'bk-started',
        status: 'confirmed',
        canCancel: true,
        event: {
          id: 'evt-1',
          eventCode: 'CHN-501',
          name: 'Chennai Carnatic Evening',
          venue: 'Music Academy, Chennai',
          dateTime: '2026-12-19T09:00:00.000Z',
        },
      }),
    ]);

    renderMyBookings(fixedNow);

    await screen.findByRole('heading', { name: 'Chennai Carnatic Evening' });
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    expect(screen.getByText('Event started')).toBeInTheDocument();
  });

  it('should open TicketPreviewModal with QR code and iOS Add to Apple Wallet sheet from MyBookingsPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue([
      makeBooking({
        id: 'bk-wallet-preview',
        status: 'confirmed',
        canCancel: true,
      }),
    ]);

    renderMyBookings(fixedNow);

    await screen.findByRole('heading', { name: 'Prateek Kuhad Silhouettes Tour' });

    await user.click(screen.getByRole('button', { name: /view ticket/i }));

    const previewDialog = screen.getByRole('dialog', { name: 'Ticket preview' });
    expect(
      within(previewDialog).getByRole('img', {
        name: /entry qr code for prateek kuhad silhouettes tour/i,
      }),
    ).toBeInTheDocument();

    await user.click(within(previewDialog).getByRole('button', { name: /add to apple wallet/i }));
    const walletDialog = screen.getByRole('dialog', { name: 'Add to Apple Wallet' });
    expect(within(walletDialog).getByRole('button', { name: 'Add' })).toBeInTheDocument();

    await user.click(within(walletDialog).getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
