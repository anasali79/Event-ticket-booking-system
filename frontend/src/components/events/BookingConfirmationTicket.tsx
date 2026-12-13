import { Link } from 'react-router-dom';
import type { Booking, Event } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime } from '../../utils/datetime';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { PerforatedTicket } from './PerforatedTicket';

export interface BookingConfirmationTicketProps {
  event: Event;
  booking: Booking;
  onDone: () => void;
}

/**
 * Printed confirmation ticket revealed inside the booking modal after `201 Created`.
 */
export function BookingConfirmationTicket({
  event,
  booking,
  onDone,
}: BookingConfirmationTicketProps) {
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
