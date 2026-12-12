import {
  buildEventSearchFilter,
  escapeRegExp,
  type EventSearchCriteria,
} from '../../../src/modules/events/eventSearchFilter';

describe('eventSearchFilter (pure unit)', () => {
  const fixedNow = new Date('2026-12-20T10:00:00.000Z');

  describe('escapeRegExp', () => {
    it('should preserve plain text without regex metacharacters', () => {
      expect(escapeRegExp('Winter Rock Fest 2026')).toBe('Winter Rock Fest 2026');
    });

    it('should escape all regex special characters including .* and (', () => {
      expect(escapeRegExp('.*')).toBe('\\.\\*');
      expect(escapeRegExp('(')).toBe('\\(');
      expect(escapeRegExp('a+b?(c)[d]{1}|^$\\')).toBe(
        'a\\+b\\?\\(c\\)\\[d\\]\\{1\\}\\|\\^\\$\\\\',
      );
    });
  });

  describe('buildEventSearchFilter', () => {
    it('should default to upcoming events (dateTime > now) when no date filter is provided', () => {
      const filter = buildEventSearchFilter({}, fixedNow);

      expect(filter).toEqual({
        dateTime: { $gt: fixedNow },
      });
    });

    it('should build case-insensitive regex filters with escaped characters for name and venue and keep upcoming default', () => {
      const filter = buildEventSearchFilter(
        {
          name: '  Rock (Live).*  ',
          venue: '  Arena [1]+  ',
        },
        fixedNow,
      );

      expect(filter).toEqual({
        name: { $regex: 'Rock \\(Live\\)\\.\\*', $options: 'i' },
        venue: { $regex: 'Arena \\[1\\]\\+', $options: 'i' },
        dateTime: { $gt: fixedNow },
      });
    });

    it('should ignore empty or whitespace-only name and venue values', () => {
      const filter = buildEventSearchFilter({ name: '   ', venue: '' }, fixedNow);

      expect(filter).toEqual({
        dateTime: { $gt: fixedNow },
      });
    });

    it('should filter by exact category while keeping upcoming default when dates are omitted', () => {
      const filter = buildEventSearchFilter({ category: 'concert' }, fixedNow);

      expect(filter).toEqual({
        category: 'concert',
        dateTime: { $gt: fixedNow },
      });
    });

    it('should allow past events when startDate and endDate are provided using inclusive $gte and $lte', () => {
      const startDate = new Date('2026-12-01T00:00:00.000Z');
      const endDate = new Date('2026-12-15T23:59:59.999Z');

      const filter = buildEventSearchFilter({ startDate, endDate }, fixedNow);

      expect(filter).toEqual({
        dateTime: { $gte: startDate, $lte: endDate },
      });
    });

    it('should support only startDate or only endDate without forcing $gt now', () => {
      const startDate = new Date('2026-12-01T00:00:00.000Z');
      const endDate = new Date('2026-12-19T23:59:59.999Z');

      expect(buildEventSearchFilter({ startDate }, fixedNow)).toEqual({
        dateTime: { $gte: startDate },
      });
      expect(buildEventSearchFilter({ endDate }, fixedNow)).toEqual({
        dateTime: { $lte: endDate },
      });
    });

    it('should build inclusive ticketPrice filters including 0 boundaries', () => {
      expect(buildEventSearchFilter({ minPrice: 0, maxPrice: 500 }, fixedNow)).toEqual({
        dateTime: { $gt: fixedNow },
        ticketPrice: { $gte: 0, $lte: 500 },
      });

      expect(buildEventSearchFilter({ minPrice: 100 }, fixedNow)).toEqual({
        dateTime: { $gt: fixedNow },
        ticketPrice: { $gte: 100 },
      });

      expect(buildEventSearchFilter({ maxPrice: 0 }, fixedNow)).toEqual({
        dateTime: { $gt: fixedNow },
        ticketPrice: { $lte: 0 },
      });
    });

    it('should AND all active criteria together in a single filter object', () => {
      const criteria: EventSearchCriteria = {
        name: 'Tech',
        venue: 'Hall',
        category: 'conference',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T23:59:59.999Z'),
        minPrice: 50,
        maxPrice: 1000,
      };

      const filter = buildEventSearchFilter(criteria, fixedNow);

      expect(filter).toEqual({
        name: { $regex: 'Tech', $options: 'i' },
        venue: { $regex: 'Hall', $options: 'i' },
        category: 'conference',
        dateTime: {
          $gte: new Date('2026-12-01T00:00:00.000Z'),
          $lte: new Date('2026-12-31T23:59:59.999Z'),
        },
        ticketPrice: { $gte: 50, $lte: 1000 },
      });
    });
  });
});
