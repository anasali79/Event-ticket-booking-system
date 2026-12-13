import type { Event } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime, isPast } from '../../utils/datetime';
import { CATEGORY_LABELS } from '../../utils/eventFilters';
import { Badge } from '../ui/Badge';
import { Button, type ButtonVariant } from '../ui/Button';
import { PerforatedTicket } from './PerforatedTicket';

export interface EventTicketProps {
  event: Event;
  onBook: (event: Event) => void;
  now?: Date;
}

interface BookButtonConfig {
  label: string;
  disabled: boolean;
  variant: ButtonVariant;
  title?: string;
  ariaLabel?: string;
}

function getBookButtonConfig(event: Event, now: Date): BookButtonConfig {
  if (isPast(event.dateTime, now)) {
    return {
      label: 'Event started',
      disabled: true,
      variant: 'secondary',
      title: 'This event has already started',
      ariaLabel: `Event started: booking closed for ${event.name}`,
    };
  }
  if (event.seatsAvailable === 0) {
    return {
      label: 'Sold out',
      disabled: true,
      variant: 'secondary',
      title: 'All seats for this event are sold out',
      ariaLabel: `Sold out: no seats remaining for ${event.name}`,
    };
  }
  return {
    label: 'Book tickets',
    disabled: false,
    variant: 'primary',
  };
}

export function EventTicket({ event, onBook, now = new Date() }: EventTicketProps) {
  const formatted = formatDateTime(event.dateTime);
  const timeText = formatted.timezoneName
    ? `${formatted.timeLabel} ${formatted.timezoneName}`
    : formatted.timeLabel;

  const buttonConfig = getBookButtonConfig(event, now);
  const lowStock = !buttonConfig.disabled && event.seatsAvailable >= 1 && event.seatsAvailable <= 10;
  const seatCountText =
    event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;

  return (
    <PerforatedTicket
      className="transition-[border-color] duration-short ease-out hover:border-field-edge"
      main={
        <>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted">{CATEGORY_LABELS[event.category]}</span>
            <span className="tabular-nums text-sm font-semibold tracking-[0.01em] text-ink">
              {event.eventCode}
            </span>
          </div>

          <h3 className="mt-2 font-display text-xl font-semibold text-ink">{event.name}</h3>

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
        </>
      }
      stub={
        <>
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

          <div>
            <Button
              variant={buttonConfig.variant}
              disabled={buttonConfig.disabled}
              title={buttonConfig.title}
              aria-label={buttonConfig.ariaLabel}
              onClick={() => onBook(event)}
              className="w-full"
            >
              {buttonConfig.label}
            </Button>
          </div>
        </>
      }
    />
  );
}
