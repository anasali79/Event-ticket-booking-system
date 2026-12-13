import { QrCode } from 'lucide-react';
import type { BookingWithEvent } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime, isPast } from '../../utils/datetime';
import { PerforatedTicket } from '../events/PerforatedTicket';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface BookingTicketProps {
  booking: BookingWithEvent;
  onCancelRequest: (booking: BookingWithEvent) => void;
  onPreviewRequest?: (booking: BookingWithEvent) => void;
  now?: Date;
}

/**
 * Printed booking record displaying event details, INR totals, status badge,
 * Void stamp for cancelled bookings, ticket preview trigger, and conditional Cancel booking action.
 */
export function BookingTicket({
  booking,
  onCancelRequest,
  onPreviewRequest,
  now = new Date(),
}: BookingTicketProps) {
  const eventFormatted = formatDateTime(booking.event.dateTime);
  const bookedFormatted = formatDateTime(booking.bookedAt);
  const cancelledFormatted = booking.cancelledAt ? formatDateTime(booking.cancelledAt) : null;

  const isCancelled = booking.status === 'cancelled';
  const hasStarted = isPast(booking.event.dateTime, now);
  const isCancellable = !isCancelled && booking.canCancel && !hasStarted;

  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;
  const eachPriceLabel = formatINR(booking.pricePerTicket);

  return (
    <PerforatedTicket
      muted={isCancelled}
      stubWidthClassName="sm:w-56"
      className="transition-[border-color] duration-short ease-out hover:border-field-edge"
      main={
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isCancelled ? (
                <Badge tone="cancelled">Cancelled</Badge>
              ) : (
                <Badge tone="confirmed">Confirmed</Badge>
              )}
              <span className="min-w-0 break-all tabular-nums text-xs text-muted">
                Ref: {booking.id}
              </span>
            </div>
            <span className="tabular-nums text-sm font-semibold tracking-[0.01em] text-ink">
              {booking.event.eventCode}
            </span>
          </div>

          <h2 className="mt-2 font-display text-xl font-semibold text-ink">
            {onPreviewRequest ? (
              <button
                type="button"
                onClick={() => onPreviewRequest(booking)}
                className="text-left transition-colors duration-micro hover:text-accent-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {booking.event.name}
              </button>
            ) : (
              booking.event.name
            )}
          </h2>

          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Venue:</dt>
              <dd className="min-w-0 text-ink">{booking.event.venue}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Event:</dt>
              <dd className="tabular-nums text-ink">{eventFormatted.fullLabel}</dd>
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
          <div className="space-y-1">
            <p className="tabular-nums text-sm font-semibold text-ink">{ticketLabel}</p>
            <p className="tabular-nums text-lg font-semibold text-ink">
              {formatINR(booking.totalPrice)}
            </p>
            <p className="tabular-nums text-xs text-muted">({eachPriceLabel} each)</p>
          </div>

          <div className="space-y-2">
            {onPreviewRequest ? (
              <Button
                variant={isCancelled ? 'secondary' : 'primary'}
                onClick={() => onPreviewRequest(booking)}
                className="w-full"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>View ticket</span>
              </Button>
            ) : null}

            {isCancelled ? (
              <div className="space-y-1.5">
                <span className="inline-block rounded-control border border-cancelled-border bg-cancelled-bg px-2 py-0.5 text-xs font-semibold text-cancelled">
                  Void
                </span>
                {cancelledFormatted ? (
                  <div className="text-xs">
                    <p className="text-muted">Cancelled on</p>
                    <p className="tabular-nums text-ink">{cancelledFormatted.fullLabel}</p>
                  </div>
                ) : null}
              </div>
            ) : isCancellable ? (
              <Button
                variant="secondary"
                onClick={() => onCancelRequest(booking)}
                className="w-full"
              >
                Cancel booking
              </Button>
            ) : (
              <p className="text-xs text-muted">Event started</p>
            )}
          </div>
        </>
      }
    />
  );
}
