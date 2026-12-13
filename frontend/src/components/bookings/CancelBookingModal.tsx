import { useCallback, useEffect, useRef, useState } from 'react';
import type { BookingWithEvent } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime } from '../../utils/datetime';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface CancelBookingModalProps {
  booking: BookingWithEvent | null;
  isCancelling?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

interface CancelBookingContentProps {
  booking: BookingWithEvent;
  isCancelling?: boolean;
  error?: string | null;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

function isPromiseLike(value: unknown): value is Promise<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'then' in value &&
    typeof (value as Promise<unknown>).then === 'function'
  );
}

function CancelBookingContent({
  booking,
  isCancelling = false,
  error,
  onBusyChange,
  onClose,
  onConfirm,
}: CancelBookingContentProps) {
  const [internalPending, setInternalPending] = useState(false);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const busy = Boolean(isCancelling || internalPending);

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);

  const formattedEventDate = formatDateTime(booking.event.dateTime);
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;

  const handleConfirm = async () => {
    if (busy || inFlightRef.current) {
      return;
    }

    const result = onConfirm();
    if (!isPromiseLike(result)) {
      return;
    }

    inFlightRef.current = true;
    setInternalPending(true);
    try {
      await result;
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setInternalPending(false);
      }
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5 border-b border-rule pb-4">
        <h3 className="font-display text-xl font-semibold text-ink">{booking.event.name}</h3>
        <p className="text-sm text-muted">{booking.event.venue}</p>
        <p className="tabular-nums text-sm text-ink">{formattedEventDate.fullLabel}</p>
        <p className="tabular-nums pt-1 text-sm font-semibold text-ink">
          {ticketLabel} ({formatINR(booking.totalPrice)})
        </p>
      </div>

      <p className="text-sm font-semibold text-ink">This cannot be undone.</p>

      {error ? (
        <p
          role="alert"
          className="rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-rule pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
          Keep booking
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={busy}
          loading={busy}
          onClick={() => void handleConfirm()}
        >
          Yes, cancel
        </Button>
      </div>
    </div>
  );
}

/**
 * Confirmation modal guarding destructive booking cancellation against accidental
 * or duplicate submission.
 */
export function CancelBookingModal({
  booking,
  isCancelling,
  error,
  onClose,
  onConfirm,
}: CancelBookingModalProps) {
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(Boolean(isCancelling));

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = Boolean(isCancelling);
  }, [isCancelling]);

  const handleBusyChange = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  const handleModalClose = useCallback(() => {
    if (!busyRef.current) {
      onCloseRef.current();
    }
  }, []);

  return (
    <Modal isOpen={Boolean(booking)} onClose={handleModalClose} title="Cancel booking">
      {booking ? (
        <CancelBookingContent
          key={booking.id}
          booking={booking}
          isCancelling={isCancelling}
          error={error}
          onBusyChange={handleBusyChange}
          onClose={handleModalClose}
          onConfirm={onConfirm}
        />
      ) : null}
    </Modal>
  );
}
