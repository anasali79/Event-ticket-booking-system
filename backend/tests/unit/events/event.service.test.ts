import { FixedClock } from '../../../src/common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../../src/common/constants';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/common/errors';
import { EventService } from '../../../src/modules/events/event.service';
import type { UpdateEventInput } from '../../../src/modules/events/event.validators';
import { FakeBookingRepository } from '../../helpers/fakeBookingRepository';
import { FakeEventRepository } from '../../helpers/fakeEventRepository';

describe('EventService (unit)', () => {
  const baseNow = new Date('2026-12-20T10:00:00.000Z');
  const futureDate = new Date('2026-12-25T18:00:00.000Z');
  const validObjectId = '507f1f77bcf86cd799439011';

  function createSut(): {
    service: EventService;
    repo: FakeEventRepository;
    bookingRepo: FakeBookingRepository;
    clock: FixedClock;
  } {
    const repo = new FakeEventRepository();
    const bookingRepo = new FakeBookingRepository();
    const clock = new FixedClock(baseNow);
    const service = new EventService(repo, clock, bookingRepo);
    return { service, repo, bookingRepo, clock };
  }

  describe('createEvent', () => {
    it('should create an event with normalized eventCode and Clock timestamps', async () => {
      // Arrange
      const { service } = createSut();

      // Act
      const created = await service.createEvent({
        eventCode: '  evt-rock-01 ',
        name: '  Winter Rock Fest  ',
        venue: '  National Stadium  ',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 1499.5,
        seatsAvailable: 500,
      });

      // Assert
      expect(created).toEqual({
        id: expect.any(String),
        eventCode: 'EVT-ROCK-01',
        name: 'Winter Rock Fest',
        venue: 'National Stadium',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 1499.5,
        seatsAvailable: 500,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
    });

    it('should allow creating a free or sold-out event (0 ticketPrice and 0 seatsAvailable)', async () => {
      const { service } = createSut();

      const created = await service.createEvent({
        eventCode: 'FREE-001',
        name: 'Community Meetup',
        venue: 'Town Hall',
        category: 'other',
        dateTime: futureDate,
        ticketPrice: 0,
        seatsAvailable: 0,
      });

      expect(created.ticketPrice).toBe(0);
      expect(created.seatsAvailable).toBe(0);
    });

    it('should reject dateTime equal to or earlier than clock.now() with 400 VALIDATION_ERROR', async () => {
      const { service } = createSut();
      const pastDates = [baseNow, new Date(baseNow.getTime() - 60_000)];

      for (const dateTime of pastDates) {
        await expect(
          service.createEvent({
            eventCode: 'PAST-01',
            name: 'Past Event',
            venue: 'Old Hall',
            category: 'conference',
            dateTime,
            ticketPrice: 100,
            seatsAvailable: 10,
          }),
        ).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        });
      }
    });

    it('should reject duplicate eventCode case-insensitively with 409 DUPLICATE_EVENT_CODE', async () => {
      const { service } = createSut();
      await service.createEvent({
        eventCode: 'CONF-2026',
        name: 'First Conf',
        venue: 'Hall A',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 200,
        seatsAvailable: 50,
      });

      try {
        await service.createEvent({
          eventCode: ' conf-2026 ',
          name: 'Second Conf',
          venue: 'Hall B',
          category: 'conference',
          dateTime: futureDate,
          ticketPrice: 300,
          seatsAvailable: 60,
        });
        fail('Expected ConflictError');
      } catch (error) {
        expect(error).toBeInstanceOf(ConflictError);
        expect((error as ConflictError).statusCode).toBe(409);
        expect((error as ConflictError).code).toBe(ERROR_CODES.DUPLICATE_EVENT_CODE);
      }
    });
  });

  describe('listUpcomingEvents', () => {
    it('should return only upcoming events (dateTime > clock.now()) sorted ascending, including sold-out events', async () => {
      const { service, repo } = createSut();

      repo.seed({
        eventCode: 'PAST-01',
        name: 'Started Yesterday',
        venue: 'Venue 1',
        category: 'other',
        dateTime: new Date('2026-12-19T10:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 20,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      repo.seed({
        eventCode: 'NOW-01',
        name: 'Starting Exactly Now',
        venue: 'Venue 2',
        category: 'sports',
        dateTime: new Date(baseNow.getTime()),
        ticketPrice: 100,
        seatsAvailable: 20,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const laterEvent = repo.seed({
        eventCode: 'UP-LATE',
        name: 'Later Future Event',
        venue: 'Venue 3',
        category: 'theatre',
        dateTime: new Date('2026-12-28T18:00:00.000Z'),
        ticketPrice: 250,
        seatsAvailable: 15,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const soonerSoldOut = repo.seed({
        eventCode: 'UP-SOON',
        name: 'Sooner Sold-Out Event',
        venue: 'Venue 4',
        category: 'concert',
        dateTime: new Date('2026-12-21T18:00:00.000Z'),
        ticketPrice: 500,
        seatsAvailable: 0,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const list = await service.listUpcomingEvents();

      expect(list.map((e) => e.id)).toEqual([soonerSoldOut.id, laterEvent.id]);
      expect(list[0].seatsAvailable).toBe(0);
    });
  });

  describe('updateEvent', () => {
    it('should update partial fields and advance updatedAt from Clock while keeping createdAt unchanged', async () => {
      const { service, clock } = createSut();
      const created = await service.createEvent({
        eventCode: 'EVT-101',
        name: 'Original Name',
        venue: 'Original Venue',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 40,
      });

      clock.advanceMs(3_600_000);
      const updated = await service.updateEvent(created.id, {
        name: '  Updated Name  ',
        ticketPrice: 150.75,
      });

      expect(updated).toEqual({
        ...created,
        name: 'Updated Name',
        ticketPrice: 150.75,
        createdAt: baseNow,
        updatedAt: new Date(baseNow.getTime() + 3_600_000),
      });
    });

    it('should allow updating an event while keeping its own eventCode (case-insensitive)', async () => {
      const { service } = createSut();
      const created = await service.createEvent({
        eventCode: 'SAME-CODE',
        name: 'Initial',
        venue: 'Arena',
        category: 'sports',
        dateTime: futureDate,
        ticketPrice: 99,
        seatsAvailable: 10,
      });

      const updated = await service.updateEvent(created.id, {
        eventCode: ' same-code ',
        venue: 'New Arena',
      });

      expect(updated.eventCode).toBe('SAME-CODE');
      expect(updated.venue).toBe('New Arena');
    });

    it('should allow updating other fields of a past event when dateTime is omitted or unchanged', async () => {
      const { service, repo, clock } = createSut();
      const pastDate = new Date('2026-12-10T18:00:00.000Z');
      const pastEvent = repo.seed({
        eventCode: 'PAST-EVT',
        name: 'Past Name',
        venue: 'Old Venue',
        category: 'theatre',
        dateTime: pastDate,
        ticketPrice: 200,
        seatsAvailable: 5,
        createdAt: pastDate,
        updatedAt: pastDate,
      });

      clock.advanceMs(60_000);
      const updatedWithoutDate = await service.updateEvent(pastEvent.id, {
        name: 'Archived Updated Name',
      });
      const updatedWithSameDate = await service.updateEvent(pastEvent.id, {
        dateTime: new Date(pastDate.getTime()),
        venue: 'Updated Archive Venue',
      });

      expect(updatedWithoutDate.name).toBe('Archived Updated Name');
      expect(updatedWithSameDate.venue).toBe('Updated Archive Venue');
      expect(updatedWithSameDate.dateTime).toEqual(pastDate);
    });

    it('should reject changing dateTime to a past or current timestamp with 400 VALIDATION_ERROR', async () => {
      const { service } = createSut();
      const created = await service.createEvent({
        eventCode: 'EVT-TIME',
        name: 'Future Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 20,
      });

      await expect(
        service.updateEvent(created.id, { dateTime: baseNow }),
      ).rejects.toBeInstanceOf(ValidationError);

      await expect(
        service.updateEvent(created.id, { dateTime: new Date(baseNow.getTime() - 1000) }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    });

    it('should reject updating eventCode to a code already used by another event with 409 DUPLICATE_EVENT_CODE', async () => {
      const { service } = createSut();
      const first = await service.createEvent({
        eventCode: 'FIRST-01',
        name: 'First',
        venue: 'Hall 1',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 20,
      });
      const second = await service.createEvent({
        eventCode: 'SECOND-02',
        name: 'Second',
        venue: 'Hall 2',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 20,
      });

      await expect(
        service.updateEvent(second.id, { eventCode: first.eventCode.toLowerCase() }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_EVENT_CODE,
      });
    });

    it('should reject malformed id with 400 VALIDATION_ERROR and missing id with 404 EVENT_NOT_FOUND', async () => {
      const { service } = createSut();

      await expect(service.updateEvent('bad-id', { name: 'New' })).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });

      await expect(service.updateEvent(validObjectId, { name: 'New' })).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
    });

    it('should reject seatsAvailable even when passed directly to EventService.updateEvent', async () => {
      const { service } = createSut();
      const created = await service.createEvent({
        eventCode: 'SEAT-GUARD',
        name: 'Guarded Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 20,
      });

      await expect(
        service.updateEvent(created.id, { seatsAvailable: 50 } as unknown as UpdateEventInput),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    });

    it('should throw 404 EVENT_NOT_FOUND if repository updateById returns null concurrently', async () => {
      const { service, repo } = createSut();
      const created = await service.createEvent({
        eventCode: 'RACE-DEL',
        name: 'Race Show',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 20,
      });
      jest.spyOn(repo, 'updateById').mockResolvedValueOnce(null);

      await expect(service.updateEvent(created.id, { name: 'Updated' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe('deleteEvent', () => {
    it('should delete an existing event by id', async () => {
      const { service, repo } = createSut();
      const created = await service.createEvent({
        eventCode: 'DEL-01',
        name: 'Delete Me',
        venue: 'Hall',
        category: 'other',
        dateTime: futureDate,
        ticketPrice: 50,
        seatsAvailable: 10,
      });

      await service.deleteEvent(created.id);

      expect(await repo.findById(created.id)).toBeNull();
    });

    it('should reject malformed id with 400 VALIDATION_ERROR and missing id with 404 EVENT_NOT_FOUND', async () => {
      const { service } = createSut();

      await expect(service.deleteEvent('not-valid')).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });

      await expect(service.deleteEvent(validObjectId)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
    });

    it('should reject deleting an event when any booking exists (confirmed or cancelled) with 409 EVENT_HAS_BOOKINGS', async () => {
      const { service, repo, bookingRepo } = createSut();
      const confirmedEvent = await service.createEvent({
        eventCode: 'HAS-BOOK-1',
        name: 'Booked Event',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 10,
      });
      const cancelledEvent = await service.createEvent({
        eventCode: 'HAS-BOOK-2',
        name: 'Cancelled Booking Event',
        venue: 'Hall',
        category: 'theatre',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 10,
      });
      const freeToDelete = await service.createEvent({
        eventCode: 'NO-BOOK-3',
        name: 'Unbooked Event',
        venue: 'Hall',
        category: 'other',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 10,
      });

      bookingRepo.seed({
        userId: '507f1f77bcf86cd799439099',
        eventId: confirmedEvent.id,
        tickets: 2,
        pricePerTicket: 100,
        totalPrice: 200,
        bookedAt: baseNow,
        status: 'confirmed',
      });
      bookingRepo.seed({
        userId: '507f1f77bcf86cd799439099',
        eventId: cancelledEvent.id,
        tickets: 1,
        pricePerTicket: 100,
        totalPrice: 100,
        bookedAt: baseNow,
        status: 'cancelled',
        cancelledAt: baseNow,
      });

      await expect(service.deleteEvent(confirmedEvent.id)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.EVENT_HAS_BOOKINGS,
      });
      await expect(service.deleteEvent(cancelledEvent.id)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.EVENT_HAS_BOOKINGS,
      });

      expect(await repo.findById(confirmedEvent.id)).not.toBeNull();
      expect(await repo.findById(cancelledEvent.id)).not.toBeNull();

      await service.deleteEvent(freeToDelete.id);
      expect(await repo.findById(freeToDelete.id)).toBeNull();
    });
  });

  describe('searchEvents', () => {
    it('should return only upcoming events sorted ascending when no date filter is provided', async () => {
      const { service, repo } = createSut();

      repo.seed({
        eventCode: 'PAST-01',
        name: 'Past Rock Night',
        venue: 'Old Arena',
        category: 'concert',
        dateTime: new Date('2026-12-10T18:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      repo.seed({
        eventCode: 'NOW-01',
        name: 'Exact Now Rock',
        venue: 'Zero Arena',
        category: 'concert',
        dateTime: new Date(baseNow.getTime()),
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const later = repo.seed({
        eventCode: 'FUT-02',
        name: 'Late Rock Fest',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: new Date('2026-12-28T18:00:00.000Z'),
        ticketPrice: 200,
        seatsAvailable: 20,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const sooner = repo.seed({
        eventCode: 'FUT-01',
        name: 'Early Rock Fest',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: new Date('2026-12-22T18:00:00.000Z'),
        ticketPrice: 150,
        seatsAvailable: 0,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const results = await service.searchEvents({});

      expect(results.map((event) => event.id)).toEqual([sooner.id, later.id]);
    });

    it('should match partial case-insensitive name/venue and escape regex characters literally', async () => {
      const { service, repo } = createSut();

      const regexLiteralEvent = repo.seed({
        eventCode: 'REG-01',
        name: 'Dev .* (Alpha)',
        venue: 'Hall [A]+',
        category: 'conference',
        dateTime: new Date('2026-12-23T10:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 25,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      repo.seed({
        eventCode: 'REG-02',
        name: 'Regular Summit',
        venue: 'Hall B',
        category: 'conference',
        dateTime: new Date('2026-12-24T10:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 25,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const starMatch = await service.searchEvents({ name: '.*' });
      const parenMatch = await service.searchEvents({ name: '(' });
      const venueMatch = await service.searchEvents({ venue: 'hall [a]+' });

      expect(starMatch.map((event) => event.id)).toEqual([regexLiteralEvent.id]);
      expect(parenMatch.map((event) => event.id)).toEqual([regexLiteralEvent.id]);
      expect(venueMatch.map((event) => event.id)).toEqual([regexLiteralEvent.id]);
    });

    it('should include past events when date filter covers the past and enforce inclusive date/price bounds', async () => {
      const { service, repo } = createSut();

      const pastMatch = repo.seed({
        eventCode: 'PAST-MATCH',
        name: 'Winter Gala',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: new Date('2026-12-12T00:00:00.000Z'),
        ticketPrice: 0,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const futureMatch = repo.seed({
        eventCode: 'FUT-MATCH',
        name: 'Winter Gala Encore',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: new Date('2026-12-25T23:59:59.999Z'),
        ticketPrice: 500,
        seatsAvailable: 15,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      repo.seed({
        eventCode: 'OUT-PRICE',
        name: 'Winter Gala VIP',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: new Date('2026-12-22T12:00:00.000Z'),
        ticketPrice: 500.01,
        seatsAvailable: 15,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      repo.seed({
        eventCode: 'OUT-CAT',
        name: 'Winter Gala Sports',
        venue: 'City Hall',
        category: 'sports',
        dateTime: new Date('2026-12-22T12:00:00.000Z'),
        ticketPrice: 200,
        seatsAvailable: 15,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const combined = await service.searchEvents({
        name: 'winter',
        venue: 'city',
        category: 'theatre',
        startDate: new Date('2026-12-12T00:00:00.000Z'),
        endDate: new Date('2026-12-25T23:59:59.999Z'),
        minPrice: 0,
        maxPrice: 500,
      });

      expect(combined.map((event) => event.id)).toEqual([pastMatch.id, futureMatch.id]);

      const onlyEnd = await service.searchEvents({
        endDate: new Date('2026-12-12T00:00:00.000Z'),
      });
      expect(onlyEnd.map((event) => event.id)).toEqual([pastMatch.id]);
    });

    it('should reject inverted date range, negative/non-finite price, or minPrice > maxPrice with 400 VALIDATION_ERROR', async () => {
      const { service } = createSut();

      await expect(
        service.searchEvents({
          startDate: new Date('2026-12-26T00:00:00.000Z'),
          endDate: new Date('2026-12-25T23:59:59.999Z'),
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });

      await expect(
        service.searchEvents({ minPrice: -1 }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });

      await expect(
        service.searchEvents({ maxPrice: Number.NaN }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });

      await expect(
        service.searchEvents({ minPrice: 300, maxPrice: 200 }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    });
  });

  describe('addSeats', () => {
    it('should increment seatsAvailable, preserve other fields and createdAt, and set updatedAt from Clock', async () => {
      // Arrange
      const { service, clock } = createSut();
      const created = await service.createEvent({
        eventCode: 'SEAT-01',
        name: 'Arena Concert',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 299.5,
        seatsAvailable: 25,
      });

      // Act
      clock.advanceMs(15 * 60 * 1000);
      const updated = await service.addSeats(created.id, 15);

      // Assert
      expect(updated).toEqual({
        ...created,
        seatsAvailable: 40,
        createdAt: baseNow,
        updatedAt: new Date(baseNow.getTime() + 15 * 60 * 1000),
      });
    });

    it('should allow adding seats to a sold-out event (0 -> n) and up to exact MAX_SEATS capacity', async () => {
      const { service, repo, clock } = createSut();
      const soldOut = repo.seed({
        eventCode: 'SOLD-OUT',
        name: 'Sold Out Show',
        venue: 'Grand Hall',
        category: 'theatre',
        dateTime: futureDate,
        ticketPrice: 150,
        seatsAvailable: 0,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const nearCap = repo.seed({
        eventCode: 'NEAR-CAP',
        name: 'Near Cap Show',
        venue: 'Grand Hall',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 150,
        seatsAvailable: DOMAIN_LIMITS.MAX_SEATS - 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      clock.advanceMs(5_000);
      const restocked = await service.addSeats(soldOut.id, 50);
      const toppedOut = await service.addSeats(nearCap.id, 10);

      expect(restocked.seatsAvailable).toBe(50);
      expect(restocked.updatedAt).toEqual(new Date(baseNow.getTime() + 5_000));
      expect(toppedOut.seatsAvailable).toBe(DOMAIN_LIMITS.MAX_SEATS);
    });

    it('should reject malformed event id with 400 VALIDATION_ERROR', async () => {
      const { service } = createSut();

      for (const badId of ['not-an-id', 'abcdefghijkl']) {
        await expect(service.addSeats(badId, 10)).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        });
      }
    });

    it('should throw 404 EVENT_NOT_FOUND when event does not exist', async () => {
      const { service } = createSut();

      await expect(service.addSeats(validObjectId, 10)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
    });

    it('should enforce integer and range bounds in service layer with 400 VALIDATION_ERROR', async () => {
      const { service, repo } = createSut();
      const created = repo.seed({
        eventCode: 'GUARD-01',
        name: 'Guarded Event',
        venue: 'Hall',
        category: 'other',
        dateTime: futureDate,
        ticketPrice: 50,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const invalidSeats: unknown[] = [
        0,
        -1,
        1.5,
        '5',
        null,
        undefined,
        Number.NaN,
        DOMAIN_LIMITS.MAX_SEATS + 1,
      ];

      for (const seats of invalidSeats) {
        await expect(
          service.addSeats(created.id, seats as number),
        ).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        });
      }

      expect((await repo.findById(created.id))?.seatsAvailable).toBe(10);
    });

    it('should throw 400 VALIDATION_ERROR and keep seats unchanged when total would exceed MAX_SEATS', async () => {
      const { service, repo } = createSut();
      const nearMax = repo.seed({
        eventCode: 'CAP-99990',
        name: 'Almost Full Stadium',
        venue: 'Mega Stadium',
        category: 'sports',
        dateTime: futureDate,
        ticketPrice: 500,
        seatsAvailable: 99_990,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      await expect(service.addSeats(nearMax.id, 11)).rejects.toMatchObject({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Total seats available cannot exceed ${DOMAIN_LIMITS.MAX_SEATS}`,
      });

      const unchanged = await repo.findById(nearMax.id);
      expect(unchanged?.seatsAvailable).toBe(99_990);
      expect(unchanged?.updatedAt).toEqual(baseNow);
    });
  });

  describe('optional imageUrl lifecycle', () => {
    it('should store optional imageUrl on create, update it cleanly, and clear it when set to null', async () => {
      const { service } = createSut();

      const created = await service.createEvent({
        eventCode: 'IMG-01',
        name: 'Visual Showcase',
        venue: 'Jio World Convention, Mumbai',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 999,
        seatsAvailable: 40,
        imageUrl: '/api/events/images/507f1f77bcf86cd799439011',
      } as Parameters<EventService['createEvent']>[0]);

      expect((created as { imageUrl?: string }).imageUrl).toBe(
        '/api/events/images/507f1f77bcf86cd799439011',
      );

      const updated = await service.updateEvent(created.id, {
        imageUrl: 'https://cdn.example.com/custom-cover.webp',
      } as UpdateEventInput);
      expect((updated as { imageUrl?: string }).imageUrl).toBe(
        'https://cdn.example.com/custom-cover.webp',
      );

      const cleared = await service.updateEvent(created.id, {
        imageUrl: null,
      } as UpdateEventInput);
      expect((cleared as { imageUrl?: string }).imageUrl).toBeUndefined();
    });
  });
});
