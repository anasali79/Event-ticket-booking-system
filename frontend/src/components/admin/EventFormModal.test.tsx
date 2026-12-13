import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../../api/events';
import { ToastProvider } from '../ui/Toast';
import type { Event } from '../../types/api';
import { toLocalInputValue, toUtcIsoFromLocal } from '../../utils/datetime';
import { EventFormModal } from './EventFormModal';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'MUM-201',
    name: 'Prateek Kuhad Silhouettes Tour',
    venue: 'NCPA Jamshed Bhabha, Mumbai',
    category: 'concert',
    dateTime: '2026-12-20T14:00:00.000Z',
    ticketPrice: 1450,
    seatsAvailable: 45,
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

function renderEventFormModal(options: {
  isOpen?: boolean;
  event?: Event | null;
  onClose?: () => void;
  onSuccess?: (event: Event) => void;
  now?: Date;
} = {}) {
  const {
    isOpen = true,
    event = null,
    onClose = vi.fn(),
    onSuccess = vi.fn(),
    now = new Date('2026-12-19T05:00:00.000Z'),
  } = options;

  const view = render(
    <ToastProvider>
      <button type="button">Trigger button</button>
      <EventFormModal
        isOpen={isOpen}
        event={event}
        onClose={onClose}
        onSuccess={onSuccess}
        now={now}
      />
    </ToastProvider>,
  );

  return { ...view, onClose, onSuccess, now };
}

describe('EventFormModal', () => {
  const fixedNow = new Date('2026-12-19T05:00:00.000Z');
  const futureLocal = toLocalInputValue('2026-12-25T14:00:00.000Z');
  const pastLocal = toLocalInputValue('2026-12-18T14:00:00.000Z');
  const nowLocal = toLocalInputValue(fixedNow.toISOString());

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should render Create event dialog with all fields, auto-uppercase eventCode, and pass axe check', async () => {
    const user = userEvent.setup();
    const { container } = renderEventFormModal({ event: null, now: fixedNow });

    const dialog = screen.getByRole('dialog', { name: 'Create event' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const codeInput = screen.getByLabelText(/event code/i);
    expect(codeInput).toHaveFocus();
    await user.type(codeInput, 'blr-indie-09');
    expect(codeInput).toHaveValue('BLR-INDIE-09');

    const categorySelect = screen.getByLabelText(/category/i);
    const options = within(categorySelect)
      .getAllByRole('option')
      .map((opt) => (opt as HTMLOptionElement).value);
    expect(options).toEqual(['concert', 'conference', 'sports', 'theatre', 'other']);

    expect(screen.getByLabelText(/seats available/i)).toBeEnabled();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should validate all fields inline on Create and reject past/now dateTime, bad price, and bad seats', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(eventsApi, 'createEventApi');

    renderEventFormModal({ event: null, now: fixedNow });

    await user.click(screen.getByRole('button', { name: 'Create event' }));
    expect(createSpy).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/event code/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/event name/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/venue/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/date and time/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/ticket price/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/seats available/i)).toHaveAttribute('aria-invalid', 'true');

    await user.type(screen.getByLabelText(/event code/i), 'AB');
    await user.type(screen.getByLabelText(/event name/i), 'A');
    await user.type(screen.getByLabelText(/venue/i), 'X');
    await user.type(screen.getByLabelText(/date and time/i), pastLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '19.999');
    await user.type(screen.getByLabelText(/seats available/i), '100001');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(createSpy).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/event code/i)).toHaveAccessibleDescription(/3 to 20/i);
    expect(screen.getByLabelText(/event name/i)).toHaveAccessibleDescription(/2 to 120/i);
    expect(screen.getByLabelText(/venue/i)).toHaveAccessibleDescription(/2 to 120/i);
    expect(screen.getByLabelText(/date and time/i)).toHaveAccessibleDescription(/future/i);
    expect(screen.getByLabelText(/ticket price/i)).toHaveAccessibleDescription(/2 decimal/i);
    expect(screen.getByLabelText(/seats available/i)).toHaveAccessibleDescription(/100,000/i);

    await user.clear(screen.getByLabelText(/date and time/i));
    await user.type(screen.getByLabelText(/date and time/i), nowLocal);
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '1000001');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '-5');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(createSpy).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/date and time/i)).toHaveAccessibleDescription(/future/i);
    expect(screen.getByLabelText(/ticket price/i)).toHaveAccessibleDescription(/1,000,000/i);
    expect(screen.getByLabelText(/seats available/i)).toHaveAccessibleDescription(/0/i);
  });

  it('should create event once, convert local dateTime to UTC ISO, fire toast, and call onSuccess/onClose', async () => {
    const user = userEvent.setup();
    const created = makeEvent({
      id: 'evt-new',
      eventCode: 'DEL-900',
      name: 'India Jazz Ensemble',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'concert',
      dateTime: toUtcIsoFromLocal(futureLocal),
      ticketPrice: 1250.5,
      seatsAvailable: 120,
    });

    let resolveCreate!: (event: Event) => void;
    const createSpy = vi.spyOn(eventsApi, 'createEventApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );

    const onSuccess = vi.fn();
    const onClose = vi.fn();
    renderEventFormModal({ event: null, onSuccess, onClose, now: fixedNow });

    await user.type(screen.getByLabelText(/event code/i), '  del-900  ');
    await user.type(screen.getByLabelText(/event name/i), '  India Jazz Ensemble  ');
    await user.type(screen.getByLabelText(/venue/i), '  Kamani Auditorium, New Delhi  ');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date and time/i), futureLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '1250.50');
    await user.type(screen.getByLabelText(/seats available/i), '120');

    const submitBtn = screen.getByRole('button', { name: 'Create event' });
    await user.click(submitBtn);
    await user.click(submitBtn);

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith({
      eventCode: 'DEL-900',
      name: 'India Jazz Ensemble',
      venue: 'Kamani Auditorium, New Delhi',
      category: 'concert',
      dateTime: toUtcIsoFromLocal(futureLocal),
      ticketPrice: 1250.5,
      seatsAvailable: 120,
    });
    expect(submitBtn).toBeDisabled();

    resolveCreate(created);

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith(created);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Event created');
  });

  it('should display 409 DUPLICATE_EVENT_CODE inline directly under the eventCode field', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'createEventApi').mockRejectedValueOnce(
      makeAxiosError(409, 'DUPLICATE_EVENT_CODE', 'Event code already exists'),
    );

    const onClose = vi.fn();
    renderEventFormModal({ event: null, onClose, now: fixedNow });

    await user.type(screen.getByLabelText(/event code/i), 'MUM-201');
    await user.type(screen.getByLabelText(/event name/i), 'Mahalaxmi Music Night');
    await user.type(screen.getByLabelText(/venue/i), 'Mahalaxmi Racecourse, Mumbai');
    await user.type(screen.getByLabelText(/date and time/i), futureLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '750');
    await user.type(screen.getByLabelText(/seats available/i), '50');

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    const codeInput = screen.getByLabelText(/event code/i);
    await waitFor(() => {
      expect(codeInput).toHaveAttribute('aria-invalid', 'true');
    });
    expect(codeInput).toHaveAccessibleDescription(
      'This event code is already in use. Enter a different code.',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('should prefill Edit form, keep seatsAvailable read-only with note, send only changed fields on PUT, and pass axe check', async () => {
    const user = userEvent.setup();
    // Event dateTime is already <= fixedNow to verify unchanged dateTime is NOT rejected on Edit
    const existing = makeEvent({
      dateTime: '2026-12-19T04:00:00.000Z',
      ticketPrice: 1450,
      seatsAvailable: 45,
    });
    const updated = { ...existing, ticketPrice: 1650 };
    const updateSpy = vi.spyOn(eventsApi, 'updateEventApi').mockResolvedValueOnce(updated);

    const onSuccess = vi.fn();
    const onClose = vi.fn();
    const { container } = renderEventFormModal({
      event: existing,
      onSuccess,
      onClose,
      now: fixedNow,
    });

    expect(screen.getByRole('dialog', { name: 'Edit event' })).toBeInTheDocument();
    expect(screen.getByLabelText(/event name/i)).toHaveFocus();
    expect(screen.getByLabelText(/event code/i)).toHaveValue(existing.eventCode);
    expect(screen.getByLabelText(/event name/i)).toHaveValue(existing.name);
    expect(screen.getByLabelText(/venue/i)).toHaveValue(existing.venue);
    expect(screen.getByLabelText(/category/i)).toHaveValue(existing.category);
    expect(screen.getByLabelText(/date and time/i)).toHaveValue(
      toLocalInputValue(existing.dateTime),
    );
    expect(screen.getByLabelText(/ticket price/i)).toHaveValue('1450');

    const seatsField = screen.getByLabelText(/seats available/i);
    expect(seatsField).toBeDisabled();
    expect(screen.getByText('Use Add seats to change seat capacity')).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();

    const priceInput = screen.getByLabelText(/ticket price/i);
    await user.clear(priceInput);
    await user.type(priceInput, '1650');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(existing.id, { ticketPrice: 1650 });
    expect(updateSpy.mock.calls[0]?.[1]).not.toHaveProperty('seatsAvailable');
    expect(updateSpy.mock.calls[0]?.[1]).not.toHaveProperty('dateTime');
    expect(onSuccess).toHaveBeenCalledWith(updated);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Event updated');
  });

  it('should validate future dateTime on Edit only when dateTime actually changes, and handle 409 DUPLICATE_EVENT_CODE', async () => {
    const user = userEvent.setup();
    const existing = makeEvent({ dateTime: '2026-12-20T14:00:00.000Z' });
    const updateSpy = vi
      .spyOn(eventsApi, 'updateEventApi')
      .mockRejectedValueOnce(
        makeAxiosError(409, 'DUPLICATE_EVENT_CODE', 'Event code already exists'),
      );

    renderEventFormModal({ event: existing, now: fixedNow });

    const dateInput = screen.getByLabelText(/date and time/i);
    await user.clear(dateInput);
    await user.type(dateInput, pastLocal);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(dateInput).toHaveAccessibleDescription(/future/i);
    expect(updateSpy).not.toHaveBeenCalled();

    await user.clear(dateInput);
    await user.type(dateInput, futureLocal);
    const codeInput = screen.getByLabelText(/event code/i);
    await user.clear(codeInput);
    await user.type(codeInput, 'BLR-088');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(existing.id, {
        eventCode: 'BLR-088',
        dateTime: toUtcIsoFromLocal(futureLocal),
      });
    });
    expect(codeInput).toHaveAccessibleDescription(
      'This event code is already in use. Enter a different code.',
    );
  });

  it('should close on Escape without submitting and skip PUT when Edit has no changes', async () => {
    const user = userEvent.setup();
    const existing = makeEvent();
    const updateSpy = vi.spyOn(eventsApi, 'updateEventApi');
    const onClose = vi.fn();

    renderEventFormModal({ event: existing, onClose, now: fixedNow });

    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateSpy).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('should accept zero ticketPrice and zero seatsAvailable on Create and surface network error inline', async () => {
    const user = userEvent.setup();
    const createSpy = vi
      .spyOn(eventsApi, 'createEventApi')
      .mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
      .mockResolvedValueOnce(
        makeEvent({
          id: 'evt-free',
          eventCode: 'HYD-001',
          name: 'Open Stage Hyderabad',
          venue: 'Lamakaan, Hyderabad',
          category: 'other',
          dateTime: toUtcIsoFromLocal(futureLocal),
          ticketPrice: 0,
          seatsAvailable: 0,
        }),
      );

    const onSuccess = vi.fn();
    renderEventFormModal({ event: null, onSuccess, now: fixedNow });

    await user.type(screen.getByLabelText(/event code/i), 'HYD-001');
    await user.type(screen.getByLabelText(/event name/i), 'Open Stage Hyderabad');
    await user.type(screen.getByLabelText(/venue/i), 'Lamakaan, Hyderabad');
    await user.selectOptions(screen.getByLabelText(/category/i), 'other');
    await user.type(screen.getByLabelText(/date and time/i), futureLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '0');
    await user.type(screen.getByLabelText(/seats available/i), '0');

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the server. Check your connection and try again.',
      );
    });

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenLastCalledWith({
      eventCode: 'HYD-001',
      name: 'Open Stage Hyderabad',
      venue: 'Lamakaan, Hyderabad',
      category: 'other',
      dateTime: toUtcIsoFromLocal(futureLocal),
      ticketPrice: 0,
      seatsAvailable: 0,
    });
  });

  it('should validate cover image type/size, upload image, attach imageUrl on create, and pass axe audit', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const uploadSpy = vi.spyOn(eventsApi, 'uploadEventImageApi').mockResolvedValueOnce({
      id: '507f1f77bcf86cd799439011',
      imageUrl: '/api/events/images/507f1f77bcf86cd799439011',
      contentType: 'image/png',
      sizeBytes: 120,
    });
    const created = makeEvent({
      id: 'evt-img',
      eventCode: 'MUM-IMG1',
      imageUrl: '/api/events/images/507f1f77bcf86cd799439011',
    });
    const createSpy = vi.spyOn(eventsApi, 'createEventApi').mockResolvedValueOnce(created);

    const { container } = renderEventFormModal({ event: null, now: fixedNow });

    const fileInput = screen.getByLabelText(/cover image/i);
    const badFile = new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' });
    await user.upload(fileInput, badFile);
    expect(uploadSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/png, jpeg, or webp/i);

    const hugeFile = new File([new Uint8Array(2 * 1024 * 1024 + 10)], 'huge.png', {
      type: 'image/png',
    });
    await user.upload(fileInput, hugeFile);
    expect(uploadSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/2 mb/i);

    const validFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'poster.png', {
      type: 'image/png',
    });
    await user.upload(fileInput, validFile);

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(validFile);
    });
    expect(screen.getByRole('img', { name: /event cover preview/i })).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();

    await user.type(screen.getByLabelText(/event code/i), 'MUM-IMG1');
    await user.type(screen.getByLabelText(/event name/i), 'Custom Poster Night');
    await user.type(screen.getByLabelText(/venue/i), 'NCPA, Mumbai');
    await user.type(screen.getByLabelText(/date and time/i), futureLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '900');
    await user.type(screen.getByLabelText(/seats available/i), '50');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        eventCode: 'MUM-IMG1',
        name: 'Custom Poster Night',
        venue: 'NCPA, Mumbai',
        category: 'concert',
        dateTime: toUtcIsoFromLocal(futureLocal),
        ticketPrice: 900,
        seatsAvailable: 50,
        imageUrl: '/api/events/images/507f1f77bcf86cd799439011',
      });
    });
  });

  it('should allow removing a custom cover image on Edit and send imageUrl null on PUT', async () => {
    const user = userEvent.setup();
    const existing = makeEvent({
      imageUrl: '/api/events/images/507f1f77bcf86cd799439011',
    });
    const updated = makeEvent({ imageUrl: undefined });
    const updateSpy = vi.spyOn(eventsApi, 'updateEventApi').mockResolvedValueOnce(updated);

    renderEventFormModal({ event: existing, now: fixedNow });

    expect(screen.getByRole('img', { name: /event cover preview/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /remove image/i }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(existing.id, { imageUrl: null });
    });
  });
});
