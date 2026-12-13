import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../../api/events';
import { ToastProvider } from '../ui/Toast';
import type { Booking, Event } from '../../types/api';
import { formatDateTime } from '../../utils/datetime';
import { BookTicketsModal } from './BookTicketsModal';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'MUM-201',
    name: 'Prateek Kuhad Silhouettes Tour',
    venue: 'NCPA Jamshed Bhabha, Mumbai',
    category: 'concert',
    dateTime: '2026-12-20T14:00:00.000Z',
    ticketPrice: 19.99,
    seatsAvailable: 5,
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

function renderModal(
  event: Event | null,
  overrides: {
    onClose?: () => void;
    onBooked?: (eventId: string, tickets: number) => void;
    onRefresh?: () => void;
  } = {},
) {
  const onClose = overrides.onClose ?? vi.fn();
  const onBooked = overrides.onBooked ?? vi.fn();
  const onRefresh = overrides.onRefresh ?? vi.fn();

  const view = render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <button type="button">Trigger button</button>
                <BookTicketsModal
                  event={event}
                  onClose={onClose}
                  onBooked={onBooked}
                  onRefresh={onRefresh}
                />
              </>
            }
          />
          <Route path="/my-bookings" element={<div>My Bookings Target</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

  return { ...view, onClose, onBooked, onRefresh };
}

describe('BookTicketsModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should display event metadata, INR per ticket, live minor-unit total, stepper bounds, and pass axe check', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ ticketPrice: 19.99, seatsAvailable: 3 });
    const formatted = formatDateTime(event.dateTime);

    const { container } = renderModal(event);

    expect(screen.getByRole('dialog', { name: 'Book tickets' })).toBeInTheDocument();
    expect(screen.getByText(event.name)).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByText(formatted.fullLabel.replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(screen.getByText('₹19.99 per ticket')).toBeInTheDocument();
    expect(screen.getByText('3 seats left')).toBeInTheDocument();

    const decreaseBtn = screen.getByRole('button', { name: /decrease/i });
    const increaseBtn = screen.getByRole('button', { name: /increase/i });
    const qtyInput = screen.getByLabelText(/number of tickets/i);

    expect(qtyInput).toHaveFocus();
    expect(qtyInput).toHaveValue('1');
    expect(decreaseBtn).toBeDisabled();
    expect(increaseBtn).toBeEnabled();
    expect(screen.getByText('₹19.99')).toBeInTheDocument();

    await user.click(increaseBtn);
    await user.click(increaseBtn);

    expect(qtyInput).toHaveValue('3');
    expect(increaseBtn).toBeDisabled();
    expect(decreaseBtn).toBeEnabled();
    expect(screen.getByText('₹59.97')).toBeInTheDocument();
    expect(container.querySelector('.animate-stepper-tick')).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should show Free for zero-priced events and reject empty, 0, negative, decimal, and over-limit inputs', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ ticketPrice: 0, seatsAvailable: 4 });

    renderModal(event);
    expect(screen.getAllByText('Free').length).toBeGreaterThan(0);

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    const confirmBtn = screen.getByRole('button', { name: 'Book tickets' });

    for (const badValue of ['', '0', '-2', '1.5', '5']) {
      await user.clear(qtyInput);
      if (badValue !== '') {
        await user.type(qtyInput, badValue);
      }
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(confirmBtn).toBeDisabled();
    }

    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(confirmBtn).toBeEnabled();
  });

  it('should prevent duplicate requests while pending, switch to confirmation ticket, fire toast, and pass axe audit', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ ticketPrice: 1450, seatsAvailable: 6 });
    let resolveBooking!: (booking: Booking) => void;
    const bookSpy = vi.spyOn(eventsApi, 'bookEventApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBooking = resolve;
        }),
    );

    const onBooked = vi.fn();
    const onClose = vi.fn();
    const { container } = renderModal(event, { onBooked, onClose });

    await user.click(screen.getByRole('button', { name: /increase/i }));
    const confirmBtn = screen.getByRole('button', { name: 'Book tickets' });

    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(bookSpy).toHaveBeenCalledTimes(1);
    expect(bookSpy).toHaveBeenCalledWith(event.id, 2);
    expect(confirmBtn).toBeDisabled();

    resolveBooking({
      id: 'bk-661a9c04',
      userId: 'u-1',
      eventId: event.id,
      tickets: 2,
      pricePerTicket: 1450,
      totalPrice: 2900,
      bookedAt: '2026-12-19T12:00:00.000Z',
      status: 'confirmed',
    });

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Tickets booked' })).toBeInTheDocument();
    });

    expect(container.querySelector('.animate-stub-confirm')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('2 tickets')).toBeInTheDocument();
    expect(screen.getByText('₹2,900.00')).toBeInTheDocument();
    expect(
      screen.getByText(formatDateTime('2026-12-19T12:00:00.000Z').fullLabel.replace(/\s+/g, ' ')),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Tickets booked');
    expect(onBooked).toHaveBeenCalledWith(event.id, 2);

    const results = await axe(container);
    expect(results).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should display backend message, refresh, and clamp quantity on 409 INSUFFICIENT_SEATS', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ seatsAvailable: 5 });
    vi.spyOn(eventsApi, 'bookEventApi').mockRejectedValueOnce(
      makeAxiosError(409, 'INSUFFICIENT_SEATS', 'Only 2 seats remain for this event.'),
    );

    const onRefresh = vi.fn();
    renderModal(event, { onRefresh });

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '5');
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Only 2 seats remain for this event.');
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(qtyInput).toHaveValue('2');
  });

  it('should display started message and call onRefresh on 409 EVENT_ALREADY_STARTED', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ seatsAvailable: 5 });
    vi.spyOn(eventsApi, 'bookEventApi').mockRejectedValueOnce(
      makeAxiosError(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot book tickets for an event that has already started',
      ),
    );

    const onRefresh = vi.fn();
    renderModal(event, { onRefresh });

    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This event has already started and can no longer be booked.',
      );
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('should display actionable retry message on network failure and close on Escape', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ seatsAvailable: 5 });
    vi.spyOn(eventsApi, 'bookEventApi').mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    );

    const onClose = vi.fn();
    renderModal(event, { onClose });

    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the server. Check your connection and try again.',
      );
    });
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should clamp quantity automatically when refreshed event seatsAvailable drops below current input', async () => {
    const user = userEvent.setup();
    const initialEvent = makeEvent({ seatsAvailable: 6 });

    const { rerender } = render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/']}>
          <BookTicketsModal
            event={initialEvent}
            onClose={vi.fn()}
            onBooked={vi.fn()}
            onRefresh={vi.fn()}
          />
        </MemoryRouter>
      </ToastProvider>,
    );

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '5');
    expect(qtyInput).toHaveValue('5');

    rerender(
      <ToastProvider>
        <MemoryRouter initialEntries={['/']}>
          <BookTicketsModal
            event={{ ...initialEvent, seatsAvailable: 2 }}
            onClose={vi.fn()}
            onBooked={vi.fn()}
            onRefresh={vi.fn()}
          />
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(qtyInput).toHaveValue('2');
    expect(screen.getByText('2 seats left')).toBeInTheDocument();
  });
});
