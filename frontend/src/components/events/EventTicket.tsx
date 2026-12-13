import type { Event } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime, isPast } from '../../utils/datetime';
import { CATEGORY_LABELS } from '../../utils/eventFilters';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface EventTicketProps {
  event: Event;
  onBook: (event: Event) => void;
  now?: Date;
}

export function EventTicket({ event, onBook, now = new Date() }: EventTicketProps) {
  const formatted = formatDateTime(event.dateTime);
  const timeText = formatted.timezoneName
    ? `${formatted.timeLabel} ${formatted.timezoneName}`
    : formatted.timeLabel;

  const started = isPast(event.dateTime, now);
  const soldOut = !started && event.seatsAvailable === 0;
  const lowStock = !started && event.seatsAvailable >= 1 && event.seatsAvailable <= 10;
  const seatCountText =
    event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;

  const actionButton = started ? (
    <Button
      variant="secondary"
      disabled
      title="This event has already started"
      aria-label={`Event started: booking closed for ${event.name}`}
      className="w-full"
    >
      Event started
    </Button>
  ) : soldOut ? (
    <Button
      variant="secondary"
      disabled
      title="All seats for this event are sold out"
      aria-label={`Sold out: no seats remaining for ${event.name}`}
      className="w-full"
    >
      Sold out
    </Button>
  ) : (
    <Button variant="primary" onClick={() => onBook(event)} className="w-full">
      Book tickets
    </Button>
  );

  return (
    <article className="relative flex flex-col overflow-hidden rounded-ticket border border-rule bg-stock transition-[border-color] duration-short ease-out hover:border-field-edge sm:flex-row">
      <div className="min-w-0 flex-1 bg-stock p-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted">{CATEGORY_LABELS[event.category]}</span>
          <span className="tabular-nums text-sm font-semibold tracking-[0.01em] text-ink">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-2 font-display text-xl font-bold text-ink">{event.name}</h3>

        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted">Venue:</dt>
            <dd className="min-w-0 text-ink">{event.venue}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted">Date:</dt>
            <dd className="tabular-nums text-ink">{formatted.dateLabel}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 text-muted">Time:</dt>
            <dd className="tabular-nums text-ink">{timeText}</dd>
          </div>
        </dl>
      </div>

      <div className="relative flex flex-col justify-between gap-4 border-t border-dashed border-rule bg-stub p-5 sm:w-56 sm:shrink-0 sm:border-l sm:border-t-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper sm:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper sm:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-2 -top-2 hidden h-4 w-4 rounded-full border border-rule bg-paper sm:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -left-2 hidden h-4 w-4 rounded-full border border-rule bg-paper sm:block"
        />

        <div className="space-y-2">
          <div>
            <p className="text-xs text-muted">Price</p>
            <p className="tabular-nums text-lg font-semibold text-ink">
              {formatINR(event.ticketPrice)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums text-sm text-ink">{seatCountText}</span>
            {lowStock ? <Badge tone="lowStock">Only {event.seatsAvailable} left</Badge> : null}
          </div>
        </div>

        <div>{actionButton}</div>
      </div>
    </article>
  );
}
