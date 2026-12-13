import type { Event } from '../../types/api';
import { EventTicket } from './EventTicket';

export interface EventProgrammeProps {
  events: Event[];
  onBook: (event: Event) => void;
  now?: Date;
  headingLevel?: 'h2' | 'h3';
}

/**
 * Renders events directly in a 4-column horizontal grid preserving chronological API ordering.
 */
export function EventProgramme({
  events,
  onBook,
  now = new Date(),
  headingLevel = 'h2',
}: EventProgrammeProps) {
  return (
    <div
      aria-label="Events programme"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {events.map((event) => (
        <EventTicket
          key={event.id}
          event={event}
          onBook={onBook}
          now={now}
          headingAs={headingLevel}
        />
      ))}
    </div>
  );
}
