import { FixedClock, SystemClock } from '../../../src/common/clock';

describe('Clock', () => {
  describe('FixedClock', () => {
    it('should return the fixed date configured on initialization', () => {
      // Arrange
      const initialDate = new Date('2026-12-20T10:00:00.000Z');
      const clock = new FixedClock(initialDate);

      // Act
      const firstRead = clock.now();
      const secondRead = clock.now();

      // Assert
      expect(firstRead.toISOString()).toBe('2026-12-20T10:00:00.000Z');
      expect(secondRead.getTime()).toBe(initialDate.getTime());
      // Mutating a returned Date must not alter the clock's internal timestamp.
      firstRead.setUTCFullYear(2030);
      expect(clock.now().getUTCFullYear()).toBe(2026);
    });

    it('should update the returned date when FixedClock time is set or advanced', () => {
      // Arrange
      const clock = new FixedClock(new Date('2026-12-20T10:00:00.000Z'));

      // Act
      clock.advanceMs(5000);
      const afterAdvance = clock.now();
      clock.setTime(new Date('2026-12-21T12:30:00.000Z'));
      const afterSet = clock.now();

      // Assert
      expect(afterAdvance.toISOString()).toBe('2026-12-20T10:00:05.000Z');
      expect(afterSet.toISOString()).toBe('2026-12-21T12:30:00.000Z');
    });
  });

  describe('SystemClock', () => {
    it('should return a valid Date instance representing system time', () => {
      // Arrange
      const clock = new SystemClock();

      // Act
      const current = clock.now();

      // Assert
      expect(current).toBeInstanceOf(Date);
      expect(Number.isNaN(current.getTime())).toBe(false);
    });
  });
});
