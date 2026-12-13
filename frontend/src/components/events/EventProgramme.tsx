import type { Event } from '../../types/api';
import { formatDateGroupLabel } from '../../utils/datetime';
import { EventTicket } from './EventTicket';

export interface EventProgrammeProps {
  events: Event[];
  onBook: (event: Event) => void;
  now?: Date;
}

interface EventDateGroup {
  label: string;
  events: Event[];
}

function groupEventsByDate(events: Event[], now: Date): EventDateGroup[] {
  const groups = new Map<string, Event[]>();
  for (const event of events) {
    const label = formatDateGroupLabel(event.dateTime, { now });
    const existing = groups.get(label);
    if (existing) {
      existing.push(event);
    } else {
      groups.set(label, [event]);
    }
  }
  return Array.from(groups.entries()).map(([label, groupEvents]) => ({
    label,
    events: groupEvents,
  }));
}

export function EventProgramme({ events, onBook, now = new Date() }: EventProgrammeProps) {
  const groups = groupEventsByDate(events, now);

  return (
    <div className="flex flex-col gap-8">
      {groups.map((group, index) => {
        const headingId = `programme-group-${index}`;
        return (
          <section key={group.label} aria-labelledby={headingId}>
            <h2 id={headingId} className="font-body text-lg font-semibold text-ink">
              {group.label}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {group.events.map((event) => (
                <EventTicket key={event.id} event={event} onBook={onBook} now={now} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
