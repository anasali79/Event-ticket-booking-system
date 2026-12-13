import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { BookingWithEvent } from '../../types/api';
import { CancelBookingModal } from './CancelBookingModal';

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-101',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 3,
    pricePerTicket: 1450,
    totalPrice: 4350,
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

describe('CancelBookingModal', () => {
  it('should render nothing when booking is null', () => {
    render(
      <CancelBookingModal booking={null} onClose={vi.fn()} onConfirm={vi.fn()} />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should display event name, ticket count, irreversibility warning, action buttons, and pass axe audit', async () => {
    const booking = makeBooking({ tickets: 3 });
    const { container } = render(
      <CancelBookingModal booking={booking} onClose={vi.fn()} onConfirm={vi.fn()} />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Cancel booking' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(booking.event.name)).toBeInTheDocument();
    expect(screen.getByText(/3 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();

    const keepBtn = screen.getByRole('button', { name: 'Keep booking' });
    const confirmBtn = screen.getByRole('button', { name: 'Yes, cancel' });
    expect(keepBtn).toBeEnabled();
    expect(confirmBtn).toBeEnabled();
    expect(confirmBtn).toHaveClass('bg-cancelled');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should call onClose on Keep booking and Escape without calling onConfirm', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <CancelBookingModal booking={makeBooking()} onClose={onClose} onConfirm={onConfirm} />,
    );

    await user.click(screen.getByRole('button', { name: 'Keep booking' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('should call onConfirm when Yes, cancel is clicked and disable buttons while cancelling', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const booking = makeBooking({ tickets: 1 });

    const { rerender } = render(
      <CancelBookingModal
        booking={booking}
        isCancelling={false}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText(/1 ticket\b/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    rerender(
      <CancelBookingModal
        booking={booking}
        isCancelling={true}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const confirmBtn = screen.getByRole('button', { name: /yes, cancel/i });
    const keepBtn = screen.getByRole('button', { name: 'Keep booking' });
    expect(confirmBtn).toBeDisabled();
    expect(confirmBtn).toHaveAttribute('aria-busy', 'true');
    expect(keepBtn).toBeDisabled();

    await user.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should prevent double-submit while an async onConfirm promise is pending', async () => {
    const user = userEvent.setup();
    let resolveConfirm!: () => void;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        }),
    );

    render(
      <CancelBookingModal booking={makeBooking()} onClose={vi.fn()} onConfirm={onConfirm} />,
    );

    const confirmBtn = screen.getByRole('button', { name: 'Yes, cancel' });
    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(confirmBtn).toBeDisabled();

    await act(async () => {
      resolveConfirm();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(confirmBtn).toBeEnabled();
    });
  });

  it('should render inline error alert when error prop is provided', () => {
    render(
      <CancelBookingModal
        booking={makeBooking()}
        error="Unable to reach the server. Check your connection and try again."
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to reach the server. Check your connection and try again.',
    );
  });
});
