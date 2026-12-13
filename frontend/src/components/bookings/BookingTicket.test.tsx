import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { BookingWithEvent } from '../../types/api';
import { formatDateTime } from '../../utils/datetime';
import { BookingTicket } from './BookingTicket';

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-661a9c04',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    pricePerTicket: 1450,
    totalPrice: 2900,
    bookedAt: '2026-12-12T08:45:00.000Z',
    status: 'confirmed',
    canCancel: true,
    event: {
      id: 'evt-1',
      eventCode: 'MUM-201',
      name: 'Prateek Kuhad Silhouettes Tour',
      venue: 'NCPA Jamshed Bhabha, Mumbai',
      dateTime: '2026-12-20T14:00:00.000Z',
    },
    ...overrides,
  };
}

describe('BookingTicket', () => {
  const now = new Date('2026-12-19T10:00:00.000Z');

  it('should render perforated ticket, event details, INR amounts, local timestamps, Confirmed badge, and Cancel booking button', async () => {
    const user = userEvent.setup();
    const onCancelRequest = vi.fn();
    const booking = makeBooking();

    const { container } = render(
      <BookingTicket booking={booking} onCancelRequest={onCancelRequest} now={now} />,
    );

    const eventFormatted = formatDateTime(booking.event.dateTime);
    const bookedFormatted = formatDateTime(booking.bookedAt);

    expect(container.querySelector('.bg-stock')).toBeInTheDocument();
    expect(container.querySelector('.bg-stub')).toBeInTheDocument();
    expect(container.querySelector('.border-dashed.border-rule')).toBeInTheDocument();

    const heading = screen.getByRole('heading', { name: booking.event.name });
    expect(heading).toHaveClass('font-display', 'text-xl');
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('MUM-201')).toBeInTheDocument();
    expect(screen.getByText(booking.event.venue)).toBeInTheDocument();
    expect(screen.getByText(eventFormatted.fullLabel.replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(screen.getByText(bookedFormatted.fullLabel.replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(screen.getByText('2 tickets')).toBeInTheDocument();
    expect(screen.getByText('₹2,900.00')).toBeInTheDocument();
    expect(screen.getByText(/₹1,450\.00 each/i)).toBeInTheDocument();

    expect(container.textContent).not.toContain('·');
    expect(container.textContent).not.toContain('→');
    expect(container.textContent).not.toContain('->');

    const cancelBtn = screen.getByRole('button', { name: 'Cancel booking' });
    expect(cancelBtn).toBeEnabled();
    await user.click(cancelBtn);
    expect(onCancelRequest).toHaveBeenCalledTimes(1);
    expect(onCancelRequest).toHaveBeenCalledWith(booking);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should display singular ticket count and Free when ticket price is zero', () => {
    const booking = makeBooking({
      tickets: 1,
      pricePerTicket: 0,
      totalPrice: 0,
    });

    render(<BookingTicket booking={booking} onCancelRequest={vi.fn()} now={now} />);

    expect(screen.getByText('1 ticket')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText(/Free each/i)).toBeInTheDocument();
  });

  it('should render Cancelled badge, Void stamp, cancelledAt date, and NO cancel button when status is cancelled', async () => {
    const booking = makeBooking({
      id: 'bk-661a8b12',
      status: 'cancelled',
      canCancel: false,
      cancelledAt: '2026-12-15T03:50:00.000Z',
      event: {
        id: 'evt-2',
        eventCode: 'DEL-104',
        name: 'Indie Brass Quartet Evening',
        venue: 'Kamani Auditorium, New Delhi',
        dateTime: '2026-12-22T13:00:00.000Z',
      },
    });
    const cancelledFormatted = formatDateTime(booking.cancelledAt!);

    const { container } = render(
      <BookingTicket booking={booking} onCancelRequest={vi.fn()} now={now} />,
    );

    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Void')).toBeInTheDocument();
    expect(screen.getByText(cancelledFormatted.fullLabel.replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Event started')).not.toBeInTheDocument();
    expect(container.querySelector('article')).toHaveClass('opacity-85');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should render NO cancel button and show Event started in text-muted when event is in the past relative to now', () => {
    const booking = makeBooking({
      status: 'confirmed',
      canCancel: true,
      event: {
        id: 'evt-past',
        eventCode: 'BLR-090',
        name: 'Bengaluru Chamber Night',
        venue: 'Chowdiah Memorial Hall, Bengaluru',
        dateTime: '2026-12-19T10:00:00.000Z',
      },
    });

    render(<BookingTicket booking={booking} onCancelRequest={vi.fn()} now={now} />);

    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    const note = screen.getByText('Event started');
    expect(note).toHaveClass('text-muted');
  });

  it('should render NO cancel button and show Event started when confirmed booking has canCancel false', () => {
    const booking = makeBooking({
      status: 'confirmed',
      canCancel: false,
    });

    render(<BookingTicket booking={booking} onCancelRequest={vi.fn()} now={now} />);

    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    const note = screen.getByText('Event started');
    expect(note).toHaveClass('text-muted');
  });

  it('should invoke onPreviewRequest when clicking View ticket button or ticket heading', async () => {
    const user = userEvent.setup();
    const onPreviewRequest = vi.fn();
    const booking = makeBooking();

    render(
      <BookingTicket
        booking={booking}
        onCancelRequest={vi.fn()}
        onPreviewRequest={onPreviewRequest}
        now={now}
      />,
    );

    await user.click(screen.getByRole('button', { name: /view ticket/i }));
    await user.click(screen.getByRole('button', { name: booking.event.name }));

    expect(onPreviewRequest).toHaveBeenCalledTimes(2);
    expect(onPreviewRequest).toHaveBeenNthCalledWith(1, booking);
    expect(onPreviewRequest).toHaveBeenNthCalledWith(2, booking);
  });
});
