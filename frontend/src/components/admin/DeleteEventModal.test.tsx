import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../../api/events';
import { ToastProvider } from '../ui/Toast';
import type { Event } from '../../types/api';
import { DeleteEventModal } from './DeleteEventModal';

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

function makeAxiosError(status: number, code: string, message: string): AxiosError {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Conflict',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
    data: { error: { code, message } },
  });
}

function renderDeleteModal(
  event: Event | null,
  overrides: { onClose?: () => void; onDeleted?: (eventId: string) => void } = {},
) {
  const onClose = overrides.onClose ?? vi.fn();
  const onDeleted = overrides.onDeleted ?? vi.fn();

  const view = render(
    <ToastProvider>
      <DeleteEventModal event={event} onClose={onClose} onDeleted={onDeleted} />
    </ToastProvider>,
  );

  return { ...view, onClose, onDeleted };
}

describe('DeleteEventModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should render event name and eventCode in confirmation dialog and pass axe check', async () => {
    const event = makeEvent();
    const { container } = renderDeleteModal(event);

    expect(screen.getByRole('dialog', { name: 'Delete event' })).toBeInTheDocument();
    expect(screen.getByText(/Prateek Kuhad Silhouettes Tour/)).toBeInTheDocument();
    expect(screen.getByText(/MUM-201/)).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should call deleteEventApi once, trigger onDeleted, fire Event deleted toast, and close', async () => {
    const user = userEvent.setup();
    const event = makeEvent();
    let resolveDelete!: () => void;
    const deleteSpy = vi.spyOn(eventsApi, 'deleteEventApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve;
        }),
    );

    const onDeleted = vi.fn();
    const onClose = vi.fn();
    renderDeleteModal(event, { onDeleted, onClose });

    const confirmBtn = screen.getByRole('button', { name: 'Delete event' });
    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).toHaveBeenCalledWith(event.id);
    expect(confirmBtn).toBeDisabled();

    resolveDelete();

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledWith(event.id);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Event deleted');
  });

  it('should show clear inline message on 409 EVENT_HAS_BOOKINGS and keep modal open without removing row', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'deleteEventApi').mockRejectedValueOnce(
      makeAxiosError(409, 'EVENT_HAS_BOOKINGS', 'Cannot delete event with existing bookings'),
    );

    const onDeleted = vi.fn();
    const onClose = vi.fn();
    renderDeleteModal(makeEvent(), { onDeleted, onClose });

    await user.click(screen.getByRole('button', { name: 'Delete event' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This event cannot be deleted because bookings already exist.',
      );
    });
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should cancel cleanly without calling deleteEventApi', async () => {
    const user = userEvent.setup();
    const deleteSpy = vi.spyOn(eventsApi, 'deleteEventApi');
    const onClose = vi.fn();

    renderDeleteModal(makeEvent(), { onClose });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(deleteSpy).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
