import { describe, expect, it } from 'vitest';
import { getEventCoverImage } from './eventImages';

describe('eventImages helper', () => {
  it('should fall back to bundled category cover assets when imageUrl is omitted', () => {
    const concertUrl = getEventCoverImage('concert');
    const conferenceUrl = getEventCoverImage('conference', '   ');

    expect(concertUrl).toBeTruthy();
    expect(conferenceUrl).toBeTruthy();
    expect(concertUrl).not.toBe(conferenceUrl);
  });

  it('should resolve relative /api/events/images/:id paths against configured backend origin', () => {
    const resolvedProd = getEventCoverImage(
      'concert',
      '/api/events/images/507f1f77bcf86cd799439011',
      'https://event-ticket-booking-system-tg8f.onrender.com/api',
    );
    expect(resolvedProd).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api/events/images/507f1f77bcf86cd799439011',
    );

    const resolvedBareOrigin = getEventCoverImage(
      'sports',
      '/api/events/images/507f1f77bcf86cd799439012',
      'https://event-ticket-booking-system-tg8f.onrender.com',
    );
    expect(resolvedBareOrigin).toBe(
      'https://event-ticket-booking-system-tg8f.onrender.com/api/events/images/507f1f77bcf86cd799439012',
    );
  });

  it('should preserve full https URLs directly when provided', () => {
    expect(
      getEventCoverImage('theatre', 'https://cdn.example.com/posters/prithvi.webp'),
    ).toBe('https://cdn.example.com/posters/prithvi.webp');
  });
});
