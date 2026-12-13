import { Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { getErrorCode, getErrorMessage } from '../../api/errors';
import { bookEventApi } from '../../api/events';
import { useToast } from '../../hooks/useToast';
import type { Booking, Event } from '../../types/api';
import { calculateTotalINR, formatINR } from '../../utils/currency';
import { formatDateTime } from '../../utils/datetime';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { PerforatedTicket } from './PerforatedTicket';

export interface BookTicketsModalProps {
  event: Event | null;
  onClose: () => void;
  onBooked: (eventId: string, ticketsBooked: number) => void;
  onRefresh: () => void;
}

interface QuantityValidation {
  valid: boolean;
  quantity: number | null;
  error: string | null;
}

function validateTicketQuantity(raw: string, seatsAvailable: number): QuantityValidation {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, quantity: null, error: 'Enter a ticket quantity of at least 1.' };
  }

  if (/^-\d*(?:\.\d+)?$/.test(trimmed)) {
    return { valid: false, quantity: null, error: 'Ticket count must be at least 1.' };
  }

  if (!/^\d+$/.test(trimmed)) {
    return { valid: false, quantity: null, error: 'Enter a whole number of tickets.' };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { valid: false, quantity: parsed, error: 'Ticket count must be at least 1.' };
  }

  if (seatsAvailable <= 0) {
    return {
      valid: false,
      quantity: parsed,
      error: 'All seats for this event are sold out.',
    };
  }

  if (parsed > seatsAvailable) {
    const noun = seatsAvailable === 1 ? 'seat' : 'seats';
    return {
      valid: false,
      quantity: parsed,
      error: `Only ${seatsAvailable} ${noun} remain for this event. Lower the ticket count to ${seatsAvailable} or fewer.`,
    };
  }

  return { valid: true, quantity: parsed, error: null };
}

interface ConfirmationViewProps {
  event: Event;
  booking: Booking;
  onDone: () => void;
}

function BookingConfirmationView({ event, booking, onDone }: ConfirmationViewProps) {
  const eventFormatted = formatDateTime(event.dateTime);
  const bookedFormatted = formatDateTime(booking.bookedAt);
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;

  return (
    <div className="animate-stub-confirm space-y-5">
      <PerforatedTicket
        stubWidthClassName="sm:w-52"
        main={
          <>
            <Badge tone="confirmed">Confirmed</Badge>
            <h3 className="mt-2 font-display text-xl font-bold text-ink">{event.name}</h3>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Venue:</dt>
                <dd className="min-w-0 text-ink">{event.venue}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Event:</dt>
                <dd className="tabular-nums text-ink">{eventFormatted.fullLabel}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Code:</dt>
                <dd className="tabular-nums font-semibold text-ink">{event.eventCode}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Booked:</dt>
                <dd className="tabular-nums text-ink">{bookedFormatted.fullLabel}</dd>
              </div>
            </dl>
          </>
        }
        stub={
          <>
            <div className="space-y-1.5 text-sm">
              <p className="font-semibold text-ink tabular-nums">{ticketLabel}</p>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Each</span>
                <span className="tabular-nums text-ink">{formatINR(booking.pricePerTicket)}</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-rule pt-1.5 font-semibold">
                <span className="text-ink">Total</span>
                <span className="tabular-nums text-ink">{formatINR(booking.totalPrice)}</span>
              </div>
            </div>
            <p className="truncate tabular-nums text-xs text-muted">Ref: {booking.id}</p>
          </>
        }
      />

      <div className="flex flex-col-reverse gap-3 border-t border-rule pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/my-bookings"
          onClick={onDone}
          className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-field-edge bg-stock px-4 py-2 text-base font-semibold text-ink transition-[background-color] duration-micro ease-out hover:bg-stub"
        >
          View my bookings
        </Link>
        <Button variant="primary" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

interface BookingFormViewProps {
  event: Event;
  onClose: () => void;
  onBooked: (eventId: string, ticketsBooked: number) => void;
  onRefresh: () => void;
  onConfirmed: (booking: Booking) => void;
}

function BookingFormView({
  event,
  onClose,
  onBooked,
  onRefresh,
  onConfirmed,
}: BookingFormViewProps) {
  const { showToast } = useToast();
  const qtyInputId = useId();
  const errorId = `${qtyInputId}-error`;

  const [qtyInput, setQtyInput] = useState('1');
  const [prevSeatsAvailable, setPrevSeatsAvailable] = useState(event.seatsAvailable);
  const [stepperTick, setStepperTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  if (event.seatsAvailable !== prevSeatsAvailable) {
    setPrevSeatsAvailable(event.seatsAvailable);
    const trimmed = qtyInput.trim();
    if (/^\d+$/.test(trimmed) && event.seatsAvailable >= 1 && Number(trimmed) > event.seatsAvailable) {
      setQtyInput(String(event.seatsAvailable));
    }
  }

  const { valid, quantity, error: validationError } = validateTicketQuantity(
    qtyInput,
    event.seatsAvailable,
  );
  const displayError = validationError ?? apiError;
  const formatted = formatDateTime(event.dateTime);
  const seatsLabel =
    event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;
  const totalAmount =
    valid && quantity !== null ? calculateTotalINR(event.ticketPrice, quantity) : null;
  const totalText = totalAmount !== null ? formatINR(totalAmount) : '₹0.00';

  const canDecrease = !submitting && quantity !== null && quantity > 1;
  const canIncrease = !submitting && quantity !== null && quantity < event.seatsAvailable;

  const updateQuantity = (nextValue: string) => {
    setQtyInput(nextValue);
    setStepperTick((prev) => prev + 1);
    setApiError(null);
  };

  const handleSubmit = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (!valid || quantity === null || inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setApiError(null);

    try {
      const createdBooking = await bookEventApi(event.id, quantity);
      onBooked(event.id, quantity);
      showToast('Tickets booked', 'success');
      onConfirmed(createdBooking);
    } catch (error) {
      const code = getErrorCode(error);
      if (code === 'INSUFFICIENT_SEATS') {
        const backendMessage = getErrorMessage(error);
        setApiError(backendMessage);
        onRefresh();
        const match = /(\d+)\s+seat/i.exec(backendMessage);
        const remaining = match ? Number(match[1]) : event.seatsAvailable;
        if (Number.isInteger(remaining) && remaining >= 1 && quantity > remaining) {
          setQtyInput(String(remaining));
        }
      } else if (code === 'EVENT_ALREADY_STARTED') {
        setApiError('This event has already started and can no longer be booked.');
        onRefresh();
      } else {
        setApiError(getErrorMessage(error));
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={(submitEvent) => void handleSubmit(submitEvent)} className="space-y-5">
      <div className="space-y-1 border-b border-rule pb-4">
        <h3 className="font-display text-xl font-bold text-ink">{event.name}</h3>
        <p className="text-sm text-muted">{event.venue}</p>
        <p className="tabular-nums text-sm text-ink">{formatted.fullLabel}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          <span className="tabular-nums font-semibold text-ink">
            {formatINR(event.ticketPrice)} per ticket
          </span>
          <span className="tabular-nums text-muted">{seatsLabel}</span>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor={qtyInputId} className="block text-sm font-semibold text-ink">
          Number of tickets
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Decrease ticket count"
            disabled={!canDecrease}
            onClick={() => {
              if (quantity !== null && quantity > 1) {
                updateQuantity(String(quantity - 1));
              }
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-field-edge bg-stock text-ink transition-[background-color,opacity,transform] duration-micro ease-out hover:bg-stub disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <input
            id={qtyInputId}
            type="text"
            inputMode="numeric"
            value={qtyInput}
            aria-invalid={validationError ? 'true' : undefined}
            aria-describedby={displayError ? errorId : undefined}
            onChange={(changeEvent) => updateQuantity(changeEvent.target.value)}
            className={[
              'min-h-[44px] w-24 rounded-control border bg-stock px-3 py-2 text-center text-base font-semibold text-ink tabular-nums',
              validationError ? 'border-cancelled' : 'border-field-edge',
            ].join(' ')}
          />

          <button
            type="button"
            aria-label="Increase ticket count"
            disabled={!canIncrease}
            onClick={() => {
              if (quantity !== null && quantity < event.seatsAvailable) {
                updateQuantity(String(quantity + 1));
              }
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-field-edge bg-stock text-ink transition-[background-color,opacity,transform] duration-micro ease-out hover:bg-stub disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex items-baseline justify-between border-t border-rule pt-4">
        <span className="text-base font-semibold text-ink">Total amount</span>
        <span
          key={stepperTick}
          className={[
            'inline-block tabular-nums text-lg font-semibold text-ink',
            stepperTick > 0 ? 'animate-stepper-tick' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {totalText}
        </span>
      </div>

      {displayError ? (
        <p
          id={errorId}
          role="alert"
          className="rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
        >
          {displayError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-rule pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={!valid || submitting} loading={submitting}>
          Book tickets
        </Button>
      </div>
    </form>
  );
}

/**
 * Modal dialog for selecting ticket quantity, submitting reservations to the Axios booking API,
 * and revealing the confirmed printed ticket stub.
 */
export function BookTicketsModal({ event, onClose, onBooked, onRefresh }: BookTicketsModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [trackedEventId, setTrackedEventId] = useState<string | null>(event?.id ?? null);

  const currentEventId = event?.id ?? null;
  if (currentEventId !== trackedEventId) {
    setTrackedEventId(currentEventId);
    setBooking(null);
  }

  const handleModalClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={handleModalClose}
      title={booking ? 'Tickets booked' : 'Book tickets'}
    >
      {event ? (
        booking ? (
          <BookingConfirmationView event={event} booking={booking} onDone={handleModalClose} />
        ) : (
          <BookingFormView
            key={event.id}
            event={event}
            onClose={handleModalClose}
            onBooked={onBooked}
            onRefresh={onRefresh}
            onConfirmed={setBooking}
          />
        )
      ) : null}
    </Modal>
  );
}
