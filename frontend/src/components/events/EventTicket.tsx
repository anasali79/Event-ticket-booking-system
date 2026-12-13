import type { Event } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime, isPast } from '../../utils/datetime';
import { CATEGORY_LABELS } from '../../utils/eventFilters';
import { getEventCoverImage } from '../../utils/eventImages';
import { Badge } from '../ui/Badge';
import { Button, type ButtonVariant } from '../ui/Button';
import { PerforatedTicket } from './PerforatedTicket';

export interface EventTicketProps {
  event: Event;
  onBook: (event: Event) => void;
  now?: Date;
  headingAs?: 'h2' | 'h3';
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

export function EventTicket({
  event,
  onBook,
  now = new Date(),
  headingAs = 'h2',
}: EventTicketProps) {
  const HeadingTag = headingAs;
  const formatted = formatDateTime(event.dateTime);
  const timeText = formatted.timezoneName
    ? `${formatted.timeLabel} ${formatted.timezoneName}`
    : formatted.timeLabel;

  const buttonConfig = getBookButtonConfig(event, now);
  const lowStock = !buttonConfig.disabled && event.seatsAvailable >= 1 && event.seatsAvailable <= 10;
  const seatCountText =
    event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;
  const coverImage = getEventCoverImage(event.category, event.imageUrl);
  const categoryLabel = CATEGORY_LABELS[event.category];

  return (
    <PerforatedTicket
      layout="vertical"
      className="group transition-[border-color] duration-short ease-out hover:border-field-edge"
      media={
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-paper-2">
          <img
            src={coverImage}
            alt={`${categoryLabel} stage visual for ${event.name}`}
            loading="lazy"
            className="h-full w-full object-cover duration-short ease-snap group-hover:scale-[1.03] motion-safe:transition-transform motion-reduce:transition-none"
          />
        </div>
      }
      main={
        <>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-muted">{categoryLabel}</span>
            <span className="tabular-nums text-xs font-semibold tracking-[0.01em] text-ink">
              {event.eventCode}
            </span>
          </div>

          <HeadingTag className="mt-2 font-display text-xl font-semibold text-ink">
            {event.name}
          </HeadingTag>

          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Venue:</dt>
              <dd className="min-w-0 truncate text-ink" title={event.venue}>
                {event.venue}
              </dd>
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
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-muted">Price</p>
              <p className="tabular-nums text-lg font-semibold text-ink">
                {formatINR(event.ticketPrice)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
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
