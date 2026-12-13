import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../../api/events';
import { ToastProvider } from '../ui/Toast';
import type { Event } from '../../types/api';
import { AddSeatsModal } from './AddSeatsModal';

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
    statusText: 'Error',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
    data: { error: { code, message } },
  });
}

function renderAddSeatsModal(
  event: Event | null,
  overrides: { onClose?: () => void; onSuccess?: (updated: Event) => void } = {},
) {
  const onClose = overrides.onClose ?? vi.fn();
  const onSuccess = overrides.onSuccess ?? vi.fn();

  const view = render(
    <ToastProvider>
      <AddSeatsModal event={event} onClose={onClose} onSuccess={onSuccess} />
    </ToastProvider>,
  );

  return { ...view, onClose, onSuccess };
}

describe('AddSeatsModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should display event name, eventCode, current seatsAvailable, and pass axe check', async () => {
    const event = makeEvent({ seatsAvailable: 12 });
    const { container } = renderAddSeatsModal(event);

    expect(screen.getByRole('dialog', { name: 'Add seats' })).toBeInTheDocument();
    expect(screen.getByLabelText(/seats to add/i)).toHaveFocus();
    expect(screen.getByText(event.name)).toBeInTheDocument();
    expect(screen.getByText(event.eventCode)).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should reject missing, 0, negative, decimal, and >100000 values inline without calling API', async () => {
    const user = userEvent.setup();
    const addSpy = vi.spyOn(eventsApi, 'addSeatsApi');
    renderAddSeatsModal(makeEvent());

    const input = screen.getByLabelText(/seats to add/i);
    const submitBtn = screen.getByRole('button', { name: 'Add seats' });

    await user.click(submitBtn);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(addSpy).not.toHaveBeenCalled();

    for (const invalid of ['0', '-5', '2.5', '100001', 'abc']) {
      await user.clear(input);
      await user.type(input, invalid);
      await user.click(submitBtn);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(addSpy).not.toHaveBeenCalled();
    }
  });

  it('should call addSeatsApi once, fire Seats added toast, update via onSuccess, and close', async () => {
    const user = userEvent.setup();
    const event = makeEvent({ seatsAvailable: 12 });
    const updated = makeEvent({ seatsAvailable: 37 });
    let resolveAdd!: (ev: Event) => void;
    const addSpy = vi.spyOn(eventsApi, 'addSeatsApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve;
        }),
    );

    const onSuccess = vi.fn();
    const onClose = vi.fn();
    renderAddSeatsModal(event, { onSuccess, onClose });

    await user.type(screen.getByLabelText(/seats to add/i), '25');
    const submitBtn = screen.getByRole('button', { name: 'Add seats' });
    await user.click(submitBtn);
    await user.click(submitBtn);

    expect(addSpy).toHaveBeenCalledTimes(1);
    expect(addSpy).toHaveBeenCalledWith(event.id, 25);
    expect(submitBtn).toBeDisabled();

    resolveAdd(updated);

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(updated);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Seats added');
  });

  it('should display API error inline and keep modal open on failure', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'addSeatsApi').mockRejectedValueOnce(
      makeAxiosError(400, 'VALIDATION_ERROR', 'Total seats available cannot exceed 100000'),
    );

    const onClose = vi.fn();
    renderAddSeatsModal(makeEvent({ seatsAvailable: 99990 }), { onClose });

    await user.type(screen.getByLabelText(/seats to add/i), '20');
    await user.click(screen.getByRole('button', { name: 'Add seats' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Total seats available cannot exceed 100000',
      );
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should close on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderAddSeatsModal(makeEvent(), { onClose });

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
