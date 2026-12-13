import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Event } from '../../types/api';
import { formatDateGroupLabel } from '../../utils/datetime';
import { EventProgramme } from './EventProgramme';

function makeEvent(id: string, name: string, dateTime: string): Event {
  return {
    id,
    eventCode: `EVT-${id.toUpperCase()}`,
    name,
    venue: 'Chowdiah Memorial Hall, Bengaluru',
    category: 'concert',
    dateTime,
    ticketPrice: 950,
    seatsAvailable: 30,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

describe('EventProgramme', () => {
  it('should group events by Today, Tomorrow, and weekday+date while preserving API order inside each group', () => {
    const now = new Date('2026-12-20T05:00:00.000Z');
    const todayEvening = '2026-12-20T13:30:00.000Z';
    const todayNight = '2026-12-20T15:30:00.000Z';
    const tomorrow = '2026-12-21T13:30:00.000Z';
    const laterDate = '2026-12-25T13:30:00.000Z';

    const events = [
      makeEvent('1', 'Morning Raga Session', todayEvening),
      makeEvent('2', 'Midnight Percussion Collective', todayNight),
      makeEvent('3', 'Deccan Design Conference', tomorrow),
      makeEvent('4', 'Winter Symphony Gala', laterDate),
    ];

    render(<EventProgramme events={events} onBook={vi.fn()} now={now} />);

    const todayLabel = formatDateGroupLabel(todayEvening, { now });
    const tomorrowLabel = formatDateGroupLabel(tomorrow, { now });
    const laterLabel = formatDateGroupLabel(laterDate, { now });

    expect(screen.getByRole('heading', { name: todayLabel })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: tomorrowLabel })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: laterLabel })).toBeInTheDocument();

    const todaySection = screen.getByRole('heading', { name: todayLabel }).closest('section');
    expect(todaySection).not.toBeNull();
    const grid = todaySection!.querySelector('.grid');
    expect(grid).toHaveClass('grid-cols-1', 'lg:grid-cols-2', 'gap-4');

    const todayHeadings = within(todaySection!).getAllByRole('heading', { level: 3 });
    expect(todayHeadings.map((h) => h.textContent)).toEqual([
      'Morning Raga Session',
      'Midnight Percussion Collective',
    ]);
  });
});
