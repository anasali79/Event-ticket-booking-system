import type {
  BookingEntity,
  BookingRepository,
  CreateBookingRecord,
} from '../../src/modules/bookings/booking.repository';

function cloneBooking(booking: BookingEntity): BookingEntity {
  return {
    ...booking,
    bookedAt: new Date(booking.bookedAt.getTime()),
    ...(booking.cancelledAt ? { cancelledAt: new Date(booking.cancelledAt.getTime()) } : {}),
  };
}

/**
 * Deterministic in-memory BookingRepository fake for unit tests (never used as production/integration DB).
 */
export class FakeBookingRepository implements BookingRepository {
  private readonly bookings: BookingEntity[] = [];
  private sequence = 0;

  private nextObjectId(): string {
    this.sequence += 1;
    return this.sequence.toString(16).padStart(24, 'b');
  }

  /**
   * Seeds a booking directly into the in-memory store for unit tests.
   */
  public seed(
    record: CreateBookingRecord & { cancelledAt?: Date },
    customId?: string,
  ): BookingEntity {
    const entity: BookingEntity = {
      id: customId ?? this.nextObjectId(),
      userId: record.userId,
      eventId: record.eventId,
      tickets: record.tickets,
      pricePerTicket: record.pricePerTicket,
      totalPrice: record.totalPrice,
      bookedAt: new Date(record.bookedAt.getTime()),
      status: record.status,
      ...(record.cancelledAt ? { cancelledAt: new Date(record.cancelledAt.getTime()) } : {}),
    };
    this.bookings.push(entity);
    return cloneBooking(entity);
  }

  public async create(data: CreateBookingRecord): Promise<BookingEntity> {
    return this.seed(data);
  }

  public async findById(id: string): Promise<BookingEntity | null> {
    const found = this.bookings.find((booking) => booking.id === id);
    return found ? cloneBooking(found) : null;
  }

  public async findByUserId(userId: string): Promise<BookingEntity[]> {
    return this.bookings
      .filter((booking) => booking.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime() || b.id.localeCompare(a.id))
      .map(cloneBooking);
  }

  public async claimCancellation(
    bookingId: string,
    userId: string,
    cancelledAt: Date,
  ): Promise<BookingEntity | null> {
    const booking = this.bookings.find(
      (item) => item.id === bookingId && item.userId === userId && item.status === 'confirmed',
    );
    if (!booking) {
      return null;
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date(cancelledAt.getTime());
    return cloneBooking(booking);
  }

  public async revertCancellation(bookingId: string, userId: string): Promise<void> {
    const booking = this.bookings.find(
      (item) => item.id === bookingId && item.userId === userId && item.status === 'cancelled',
    );
    if (!booking) {
      return;
    }

    booking.status = 'confirmed';
    delete booking.cancelledAt;
  }

  public async existsForEvent(eventId: string): Promise<boolean> {
    return this.bookings.some((booking) => booking.eventId === eventId);
  }

  public getAll(): BookingEntity[] {
    return this.bookings.map(cloneBooking);
  }
}
