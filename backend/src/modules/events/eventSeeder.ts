import type { Clock } from '../../common/clock';
import type { EventCategory } from '../../common/constants';
import type { EventEntity, EventRepository } from './event.repository';

/**
 * Specification for a deterministic relative-offset demo event seed entry.
 */
export interface DemoEventDefinition {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** Positive offset in hours added to `clock.now()` so seeded events always start in the future. */
  offsetHours: number;
  ticketPrice: number;
  seatsAvailable: number;
}

/**
 * Dependencies injected into `seedEvents` for isolated testing and CLI execution.
 */
export interface SeedEventsDeps {
  eventRepository: Pick<EventRepository, 'findByEventCode' | 'create'>;
  clock: Clock;
  events?: readonly DemoEventDefinition[];
}

/**
 * Outcome summary returned by `seedEvents`.
 */
export interface SeedEventsResult {
  createdCount: number;
  skippedCount: number;
  events: EventEntity[];
}

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Curated realistic Indian live events spanning every category, price tier, and inventory state.
 */
export const DEFAULT_DEMO_EVENTS: readonly DemoEventDefinition[] = [
  {
    eventCode: 'MUM-NH7-26',
    name: 'NH7 Weekender Stage',
    venue: 'Mahalaxmi Lawns, Pune',
    category: 'concert',
    offsetHours: 2,
    ticketPrice: 2499,
    seatsAvailable: 140,
  },
  {
    eventCode: 'BLR-OPEN-01',
    name: 'Indiranagar Open Mic Night',
    venue: 'Lahe Lahe Courtyard, Bengaluru',
    category: 'other',
    offsetHours: 4,
    ticketPrice: 0,
    seatsAvailable: 35,
  },
  {
    eventCode: 'MUM-PRITHVI',
    name: 'Prithvi Evening Play',
    venue: 'Prithvi Theatre, Juhu, Mumbai',
    category: 'theatre',
    offsetHours: 24,
    ticketPrice: 600,
    seatsAvailable: 6,
  },
  {
    eventCode: 'BLR-DERBY-1',
    name: 'Bengaluru Derby Match',
    venue: 'Kanteerava Stadium, Bengaluru',
    category: 'sports',
    offsetHours: 28,
    ticketPrice: 850,
    seatsAvailable: 260,
  },
  {
    eventCode: 'REACT-IN26',
    name: 'React India Summit',
    venue: 'Nehru Centre Auditorium, Mumbai',
    category: 'conference',
    offsetHours: 52,
    ticketPrice: 3999,
    seatsAvailable: 48,
  },
  {
    eventCode: 'DEL-JAZZ-04',
    name: 'Indie Brass Quartet Evening',
    venue: 'Kamani Auditorium, New Delhi',
    category: 'concert',
    offsetHours: 76,
    ticketPrice: 1450,
    seatsAvailable: 95,
  },
  {
    eventCode: 'HYD-CLOUD-8',
    name: 'India Cloud & Systems Con',
    venue: 'HICC Novotel, Hyderabad',
    category: 'conference',
    offsetHours: 100,
    ticketPrice: 1999,
    seatsAvailable: 0,
  },
  {
    eventCode: 'CHE-OPEN-26',
    name: 'Marina Badminton Invitational',
    venue: 'Jawaharlal Nehru Indoor Stadium, Chennai',
    category: 'sports',
    offsetHours: 124,
    ticketPrice: 450,
    seatsAvailable: 180,
  },
  {
    eventCode: 'MUM-NCPA-19',
    name: 'NCPA Symphony & Chamber Hour',
    venue: 'Jamshed Bhabha Theatre, Mumbai',
    category: 'theatre',
    offsetHours: 148,
    ticketPrice: 1200,
    seatsAvailable: 8,
  },
  {
    eventCode: 'GOA-FEST-26',
    name: 'Sunburn Twilight Cultural Showcase',
    venue: 'Vagator Hilltop, Goa',
    category: 'other',
    offsetHours: 192,
    ticketPrice: 1750,
    seatsAvailable: 300,
  },
];

/**
 * Idempotently seeds upcoming events into the repository using relative offsets from `clock.now()`.
 * Existing events matching the normalized `eventCode` are skipped without mutating inventory.
 *
 * @param deps - Repository abstraction, deterministic clock, and optional custom seed list.
 * @returns Counts of newly created and skipped records alongside resolved event entities.
 */
export async function seedEvents(deps: SeedEventsDeps): Promise<SeedEventsResult> {
  const definitions = deps.events ?? DEFAULT_DEMO_EVENTS;
  const now = deps.clock.now();

  let createdCount = 0;
  let skippedCount = 0;
  const events: EventEntity[] = [];

  for (const item of definitions) {
    const normalizedCode = item.eventCode.trim().toUpperCase();
    const existing = await deps.eventRepository.findByEventCode(normalizedCode);
    if (existing) {
      skippedCount += 1;
      events.push(existing);
      continue;
    }

    const eventDate = new Date(now.getTime() + item.offsetHours * MS_PER_HOUR);
    const created = await deps.eventRepository.create({
      eventCode: normalizedCode,
      name: item.name.trim(),
      venue: item.venue.trim(),
      category: item.category,
      dateTime: eventDate,
      ticketPrice: item.ticketPrice,
      seatsAvailable: item.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    });

    createdCount += 1;
    events.push(created);
  }

  return {
    createdCount,
    skippedCount,
    events,
  };
}
