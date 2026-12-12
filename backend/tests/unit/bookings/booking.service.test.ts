import { FixedClock } from '../../../src/common/clock';
import { ERROR_CODES } from '../../../src/common/constants';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/common/errors';
import { BookingService } from '../../../src/modules/bookings/booking.service';
import { FakeBookingRepository } from '../../helpers/fakeBookingRepository';
import { FakeEventRepository } from '../../helpers/fakeEventRepository';

describe('BookingService (unit)', () => {
  const baseNow = new Date('2026-12-20T10:00:00.000Z');
  const futureDate = new Date('2026-12-25T18:00:00.000Z');
  const userId = '507f1f77bcf86cd799439099';
  const missingEventId = '507f1f77bcf86cd799439011';

  function createSut(): {
    service: BookingService;
    bookingRepo: FakeBookingRepository;
    eventRepo: FakeEventRepository;
    clock: FixedClock;
  } {
    const bookingRepo = new FakeBookingRepository();
    const eventRepo = new FakeEventRepository();
    const clock = new FixedClock(baseNow);
    const service = new BookingService(bookingRepo, eventRepo, clock);
    return { service, bookingRepo, eventRepo, clock };
  }

  describe('book', () => {
    it('should reserve seats, compute totalPrice in integer minor units, snapshot pricePerTicket, and persist booking', async () => {
      // Arrange
      const { service, bookingRepo, eventRepo, clock } = createSut();
      const event = eventRepo.seed({
        eventCode: 'CONC-01',
        name: 'Indie Acoustic Night',
        venue: 'Blue Note Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 19.99,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      // Act
      clock.advanceMs(60_000);
      const expectedNow = new Date(baseNow.getTime() + 60_000);
      const booking = await service.book(userId, event.id, 3);

      // Assert
      expect(booking).toEqual({
        id: expect.any(String),
        userId,
        eventId: event.id,
        tickets: 3,
        pricePerTicket: 19.99,
        totalPrice: 59.97,
        bookedAt: expectedNow,
        status: 'confirmed',
      });
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(7);
      expect((await eventRepo.findById(event.id))?.updatedAt).toEqual(expectedNow);
      expect(bookingRepo.getAll()).toHaveLength(1);
    });

    it('should support booking a free event (ticketPrice: 0) and booking all remaining seats to 0', async () => {
      const { service, eventRepo } = createSut();
      const freeEvent = eventRepo.seed({
        eventCode: 'FREE-01',
        name: 'Open Mic Evening',
        venue: 'Community Park',
        category: 'other',
        dateTime: new Date(baseNow.getTime() + 1_000), // now + 1s boundary allowed
        ticketPrice: 0,
        seatsAvailable: 4,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const booking = await service.book(userId, freeEvent.id, 4);

      expect(booking.pricePerTicket).toBe(0);
      expect(booking.totalPrice).toBe(0);
      expect((await eventRepo.findById(freeEvent.id))?.seatsAvailable).toBe(0);
    });

    it('should reject malformed eventId with 400 VALIDATION_ERROR without creating a booking', async () => {
      const { service, bookingRepo } = createSut();

      for (const badId of ['bad-id', 'abcdefghijkl']) {
        await expect(service.book(userId, badId, 1)).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        });
      }

      expect(bookingRepo.getAll()).toHaveLength(0);
    });

    it('should reject invalid ticket counts with 400 INVALID_TICKET_COUNT without changing seats or creating booking', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'TKT-CHK',
        name: 'Ticket Check',
        venue: 'Hall',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const badCounts: unknown[] = [
        0,
        -1,
        1.5,
        '2',
        null,
        undefined,
        Number.NaN,
        Number.POSITIVE_INFINITY,
      ];
      for (const tickets of badCounts) {
        await expect(service.book(userId, event.id, tickets as number)).rejects.toThrow(
          ValidationError,
        );
        await expect(service.book(userId, event.id, tickets as number)).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.INVALID_TICKET_COUNT,
        });
      }

      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
      expect(bookingRepo.getAll()).toHaveLength(0);
    });

    it('should throw 404 EVENT_NOT_FOUND when event does not exist', async () => {
      const { service, bookingRepo } = createSut();

      await expect(service.book(userId, missingEventId, 2)).rejects.toThrow(NotFoundError);
      await expect(service.book(userId, missingEventId, 2)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
      expect(bookingRepo.getAll()).toHaveLength(0);
    });

    it('should reject booking an event that has started (dateTime <= now) with 409 EVENT_ALREADY_STARTED', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const exactNowEvent = eventRepo.seed({
        eventCode: 'NOW-01',
        name: 'Starting Exact Now',
        venue: 'Hall',
        category: 'sports',
        dateTime: new Date(baseNow.getTime()),
        ticketPrice: 50,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const pastEvent = eventRepo.seed({
        eventCode: 'PAST-01',
        name: 'Already Past',
        venue: 'Hall',
        category: 'theatre',
        dateTime: new Date(baseNow.getTime() - 1_000),
        ticketPrice: 50,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      for (const event of [exactNowEvent, pastEvent]) {
        await expect(service.book(userId, event.id, 1)).rejects.toThrow(ConflictError);
        await expect(service.book(userId, event.id, 1)).rejects.toMatchObject({
          statusCode: 409,
          code: ERROR_CODES.EVENT_ALREADY_STARTED,
        });
        expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
      }
      expect(bookingRepo.getAll()).toHaveLength(0);
    });

    it('should reject booking more seats than available or sold-out events with 409 INSUFFICIENT_SEATS', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const limited = eventRepo.seed({
        eventCode: 'LIM-01',
        name: 'Limited Show',
        venue: 'Small Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 120,
        seatsAvailable: 3,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const soldOut = eventRepo.seed({
        eventCode: 'SOLD-01',
        name: 'Sold Out Show',
        venue: 'Small Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 120,
        seatsAvailable: 0,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      await expect(service.book(userId, limited.id, 4)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.INSUFFICIENT_SEATS,
      });
      await expect(service.book(userId, soldOut.id, 1)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.INSUFFICIENT_SEATS,
      });

      expect((await eventRepo.findById(limited.id))?.seatsAvailable).toBe(3);
      expect((await eventRepo.findById(soldOut.id))?.seatsAvailable).toBe(0);
      expect(bookingRepo.getAll()).toHaveLength(0);
    });

    it('should compensate by calling releaseSeats and rethrowing when bookingRepository.create fails after reserveSeats', async () => {
      // Arrange
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'COMP-01',
        name: 'Compensated Event',
        venue: 'Hall',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 250,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const releaseSpy = jest.spyOn(eventRepo, 'releaseSeats');
      jest
        .spyOn(bookingRepo, 'create')
        .mockRejectedValueOnce(new Error('Simulated DB write failure'));

      // Act & Assert
      await expect(service.book(userId, event.id, 4)).rejects.toThrow('Simulated DB write failure');
      expect(releaseSpy).toHaveBeenCalledTimes(1);
      expect(releaseSpy).toHaveBeenCalledWith(event.id, 4, baseNow);
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
      expect(bookingRepo.getAll()).toHaveLength(0);
    });
  });
});
