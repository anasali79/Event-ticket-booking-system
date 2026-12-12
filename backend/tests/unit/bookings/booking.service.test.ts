import { FixedClock } from '../../../src/common/clock';
import { ERROR_CODES } from '../../../src/common/constants';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/common/errors';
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

  describe('listMyBookings', () => {
    const otherUserId = '507f1f77bcf86cd799439088';

    it('should return an empty array when the caller has no bookings without querying events', async () => {
      const { service, eventRepo } = createSut();
      const findByIdsSpy = jest.spyOn(eventRepo, 'findByIds');

      const result = await service.listMyBookings(userId);

      expect(result).toEqual([]);
      expect(findByIdsSpy).not.toHaveBeenCalled();
    });

    it('should return only caller bookings sorted newest-first with event summary and computed canCancel', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const eventA = eventRepo.seed({
        eventCode: 'EVT-A',
        name: 'First Concert',
        venue: 'Arena A',
        category: 'concert',
        dateTime: new Date('2026-12-26T18:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 50,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const eventB = eventRepo.seed({
        eventCode: 'EVT-B',
        name: 'Second Conference',
        venue: 'Hall B',
        category: 'conference',
        dateTime: new Date('2026-12-29T09:00:00.000Z'),
        ticketPrice: 250,
        seatsAvailable: 20,
        createdAt: baseNow,
        updatedAt: baseNow,
      });

      const older = bookingRepo.seed({
        userId,
        eventId: eventA.id,
        tickets: 2,
        pricePerTicket: 100,
        totalPrice: 200,
        bookedAt: new Date('2026-12-20T09:00:00.000Z'),
        status: 'confirmed',
      });
      const cancelled = bookingRepo.seed({
        userId,
        eventId: eventB.id,
        tickets: 1,
        pricePerTicket: 250,
        totalPrice: 250,
        bookedAt: new Date('2026-12-20T09:30:00.000Z'),
        status: 'cancelled',
        cancelledAt: new Date('2026-12-20T09:45:00.000Z'),
      });
      const newest = bookingRepo.seed({
        userId,
        eventId: eventB.id,
        tickets: 3,
        pricePerTicket: 250,
        totalPrice: 750,
        bookedAt: new Date('2026-12-20T09:50:00.000Z'),
        status: 'confirmed',
      });
      // Another user's booking must not appear
      bookingRepo.seed({
        userId: otherUserId,
        eventId: eventA.id,
        tickets: 1,
        pricePerTicket: 100,
        totalPrice: 100,
        bookedAt: new Date('2026-12-20T09:59:00.000Z'),
        status: 'confirmed',
      });

      const results = await service.listMyBookings(userId);

      expect(results.map((b) => b.id)).toEqual([newest.id, cancelled.id, older.id]);
      expect(results[0]).toEqual({
        ...newest,
        event: {
          id: eventB.id,
          eventCode: 'EVT-B',
          name: 'Second Conference',
          venue: 'Hall B',
          dateTime: eventB.dateTime,
        },
        canCancel: true,
      });
      expect(results[1].canCancel).toBe(false);
      expect(results[1].cancelledAt).toEqual(new Date('2026-12-20T09:45:00.000Z'));
      expect(results[2].canCancel).toBe(true);
    });

    it('should evaluate canCancel boundaries deterministically with FixedClock', async () => {
      const { service, bookingRepo, eventRepo, clock } = createSut();
      const boundaryStart = new Date(baseNow.getTime() + 60_000);
      const event = eventRepo.seed({
        eventCode: 'BND-01',
        name: 'Boundary Show',
        venue: 'Stage 1',
        category: 'theatre',
        dateTime: boundaryStart,
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 1,
        pricePerTicket: 100,
        totalPrice: 100,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      // 1ms before start -> true
      clock.setTime(new Date(boundaryStart.getTime() - 1));
      expect((await service.listMyBookings(userId))[0].canCancel).toBe(true);

      // exact start time (dateTime === now) -> false
      clock.setTime(boundaryStart);
      expect((await service.listMyBookings(userId))[0].canCancel).toBe(false);

      // after start -> false
      clock.advanceMs(1);
      expect((await service.listMyBookings(userId))[0].canCancel).toBe(false);
    });

    it('should throw 404 EVENT_NOT_FOUND if a booking references a missing event', async () => {
      const { service, bookingRepo } = createSut();
      bookingRepo.seed({
        userId,
        eventId: missingEventId,
        tickets: 1,
        pricePerTicket: 50,
        totalPrice: 50,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      await expect(service.listMyBookings(userId)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
    });
  });

  describe('cancelBooking', () => {
    const otherUserId = '507f1f77bcf86cd799439088';

    it('should cancel a confirmed future booking, set cancelledAt from Clock, and release seats', async () => {
      const { service, bookingRepo, eventRepo, clock } = createSut();
      const event = eventRepo.seed({
        eventCode: 'CANC-01',
        name: 'Cancellable Concert',
        venue: 'Main Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 19.99,
        seatsAvailable: 7,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 3,
        pricePerTicket: 19.99,
        totalPrice: 59.97,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      clock.advanceMs(120_000);
      const cancelTime = new Date(baseNow.getTime() + 120_000);
      const cancelled = await service.cancelBooking(userId, booking.id);

      expect(cancelled).toEqual({
        ...booking,
        status: 'cancelled',
        cancelledAt: cancelTime,
      });
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
      expect((await eventRepo.findById(event.id))?.updatedAt).toEqual(cancelTime);
    });

    it('should reject malformed bookingId with 400 VALIDATION_ERROR', async () => {
      const { service } = createSut();

      for (const badId of ['invalid-id', 'abcdefghijkl']) {
        await expect(service.cancelBooking(userId, badId)).rejects.toMatchObject({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
        });
      }
    });

    it('should throw 404 BOOKING_NOT_FOUND when booking does not exist', async () => {
      const { service } = createSut();

      await expect(service.cancelBooking(userId, missingEventId)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.BOOKING_NOT_FOUND,
      });
    });

    it('should reject non-owner cancellation with 403 NOT_BOOKING_OWNER leaving booking and seats unchanged', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'OWN-01',
        name: 'Owned Show',
        venue: 'Hall',
        category: 'theatre',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 5,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 2,
        pricePerTicket: 100,
        totalPrice: 200,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      await expect(service.cancelBooking(otherUserId, booking.id)).rejects.toThrow(ForbiddenError);
      await expect(service.cancelBooking(otherUserId, booking.id)).rejects.toMatchObject({
        statusCode: 403,
        code: ERROR_CODES.NOT_BOOKING_OWNER,
      });
      expect((await bookingRepo.findById(booking.id))?.status).toBe('confirmed');
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(5);
    });

    it('should reject already-cancelled booking with 409 BOOKING_ALREADY_CANCELLED without returning seats twice', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'DBL-01',
        name: 'Double Cancel Show',
        venue: 'Hall',
        category: 'sports',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 3,
        pricePerTicket: 100,
        totalPrice: 300,
        bookedAt: baseNow,
        status: 'cancelled',
        cancelledAt: baseNow,
      });

      await expect(service.cancelBooking(userId, booking.id)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.BOOKING_ALREADY_CANCELLED,
      });
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(10);
    });

    it('should reject cancellation when event has started (dateTime <= now) with 409 EVENT_ALREADY_STARTED', async () => {
      const { service, bookingRepo, eventRepo, clock } = createSut();
      const event = eventRepo.seed({
        eventCode: 'STARTED-01',
        name: 'Started Event',
        venue: 'Hall',
        category: 'conference',
        dateTime: new Date(baseNow.getTime() + 60_000),
        ticketPrice: 150,
        seatsAvailable: 8,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 2,
        pricePerTicket: 150,
        totalPrice: 300,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      // Exact boundary: dateTime === now
      clock.setTime(event.dateTime);
      await expect(service.cancelBooking(userId, booking.id)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.EVENT_ALREADY_STARTED,
      });

      expect((await bookingRepo.findById(booking.id))?.status).toBe('confirmed');
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(8);
    });

    it('should throw 404 EVENT_NOT_FOUND when booking references a missing event during cancellation', async () => {
      const { service, bookingRepo } = createSut();
      const booking = bookingRepo.seed({
        userId,
        eventId: missingEventId,
        tickets: 1,
        pricePerTicket: 100,
        totalPrice: 100,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      await expect(service.cancelBooking(userId, booking.id)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
    });

    it('should reject with 409 BOOKING_ALREADY_CANCELLED without releasing seats when atomic claimCancellation loses a race', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'RACE-CANC',
        name: 'Race Cancel',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 100,
        seatsAvailable: 5,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 2,
        pricePerTicket: 100,
        totalPrice: 200,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      jest.spyOn(bookingRepo, 'claimCancellation').mockResolvedValueOnce(null);
      const releaseSpy = jest.spyOn(eventRepo, 'releaseSeats');

      await expect(service.cancelBooking(userId, booking.id)).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.BOOKING_ALREADY_CANCELLED,
      });
      expect(releaseSpy).not.toHaveBeenCalled();
    });

    it('should revert booking status back to confirmed and clear cancelledAt when releaseSeats fails or returns null', async () => {
      const { service, bookingRepo, eventRepo } = createSut();
      const event = eventRepo.seed({
        eventCode: 'COMP-CANC',
        name: 'Cancel Compensation',
        venue: 'Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 200,
        seatsAvailable: 6,
        createdAt: baseNow,
        updatedAt: baseNow,
      });
      const booking = bookingRepo.seed({
        userId,
        eventId: event.id,
        tickets: 4,
        pricePerTicket: 200,
        totalPrice: 800,
        bookedAt: baseNow,
        status: 'confirmed',
      });

      // Case 1: releaseSeats rejects
      jest
        .spyOn(eventRepo, 'releaseSeats')
        .mockRejectedValueOnce(new Error('Simulated seat release failure'));

      await expect(service.cancelBooking(userId, booking.id)).rejects.toThrow(
        'Simulated seat release failure',
      );
      const afterReject = await bookingRepo.findById(booking.id);
      expect(afterReject?.status).toBe('confirmed');
      expect(afterReject?.cancelledAt).toBeUndefined();
      expect((await eventRepo.findById(event.id))?.seatsAvailable).toBe(6);

      // Case 2: releaseSeats returns null (event missing during seat return)
      jest.spyOn(eventRepo, 'releaseSeats').mockResolvedValueOnce(null);

      await expect(service.cancelBooking(userId, booking.id)).rejects.toMatchObject({
        statusCode: 404,
        code: ERROR_CODES.EVENT_NOT_FOUND,
      });
      const afterNull = await bookingRepo.findById(booking.id);
      expect(afterNull?.status).toBe('confirmed');
      expect(afterNull?.cancelledAt).toBeUndefined();
    });
  });
});
