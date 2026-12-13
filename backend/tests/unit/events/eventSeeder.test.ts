import { FixedClock } from '../../../src/common/clock';
import { DEFAULT_DEMO_EVENTS, seedEvents } from '../../../src/modules/events/eventSeeder';
import { FakeEventRepository } from '../../helpers/fakeEventRepository';

describe('seedEvents', () => {
  const fixedNow = new Date('2026-12-13T13:30:00.000Z');

  it('should create all curated demo events with future timestamps relative to Clock when absent', async () => {
    // Arrange
    const eventRepo = new FakeEventRepository();
    const clock = new FixedClock(fixedNow);

    // Act
    const result = await seedEvents({
      eventRepository: eventRepo,
      clock,
    });

    // Assert
    expect(result.createdCount).toBe(DEFAULT_DEMO_EVENTS.length);
    expect(result.skippedCount).toBe(0);
    expect(result.events).toHaveLength(DEFAULT_DEMO_EVENTS.length);
    for (const ev of result.events) {
      expect(ev.dateTime.getTime()).toBeGreaterThan(fixedNow.getTime());
      expect(ev.eventCode).toBe(ev.eventCode.toUpperCase());
    }
    expect(result.events.some((ev) => ev.ticketPrice === 0)).toBe(true);
    expect(result.events.some((ev) => ev.seatsAvailable === 0)).toBe(true);
    expect(result.events.some((ev) => ev.seatsAvailable > 0 && ev.seatsAvailable <= 10)).toBe(true);
  });

  it('should be idempotent so running twice skips already existing eventCodes cleanly', async () => {
    // Arrange
    const eventRepo = new FakeEventRepository();
    const clock = new FixedClock(fixedNow);

    // Act
    const first = await seedEvents({ eventRepository: eventRepo, clock });
    const second = await seedEvents({ eventRepository: eventRepo, clock });

    // Assert
    expect(first.createdCount).toBe(DEFAULT_DEMO_EVENTS.length);
    expect(second.createdCount).toBe(0);
    expect(second.skippedCount).toBe(DEFAULT_DEMO_EVENTS.length);
    expect(second.events).toHaveLength(DEFAULT_DEMO_EVENTS.length);
  });

  it('should normalize custom lowercase event codes and skip duplicates when mixed with existing records', async () => {
    // Arrange
    const eventRepo = new FakeEventRepository();
    const clock = new FixedClock(fixedNow);
    await seedEvents({
      eventRepository: eventRepo,
      clock,
      events: [
        {
          eventCode: '  ind-custom-1 ',
          name: 'Custom Studio Live',
          venue: 'Studio X, Mumbai',
          category: 'concert',
          offsetHours: 6,
          ticketPrice: 500,
          seatsAvailable: 20,
        },
      ],
    });

    // Act
    const second = await seedEvents({
      eventRepository: eventRepo,
      clock,
      events: [
        {
          eventCode: 'IND-CUSTOM-1',
          name: 'Custom Studio Live Duplicate',
          venue: 'Studio X, Mumbai',
          category: 'concert',
          offsetHours: 6,
          ticketPrice: 500,
          seatsAvailable: 20,
        },
        {
          eventCode: 'ind-custom-2',
          name: 'Acoustic Balcony Set',
          venue: 'Bandra Amphitheatre, Mumbai',
          category: 'other',
          offsetHours: 30,
          ticketPrice: 350,
          seatsAvailable: 40,
        },
      ],
    });

    // Assert
    expect(second.createdCount).toBe(1);
    expect(second.skippedCount).toBe(1);
    expect(second.events.map((ev) => ev.eventCode)).toEqual(['IND-CUSTOM-1', 'IND-CUSTOM-2']);
  });
});
