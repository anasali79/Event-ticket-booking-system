import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Event } from '../../types/api';
import { formatDateTime } from '../../utils/datetime';
import { EventTicket } from './EventTicket';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'MUM-201',
    name: 'Prateek Kuhad Silhouettes Tour',
    venue: 'NCPA Jamshed Bhabha, Mumbai',
    category: 'concert',
    dateTime: '2026-12-20T14:00:00.000Z',
    ticketPrice: 1450,
    seatsAvailable: 25,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('EventTicket', () => {
  const now = new Date('2026-12-19T10:00:00.000Z');

  it('should render printed ticket structure, event details, local time with timezone, INR price, and no middle dots', () => {
    const event = makeEvent();
    const { container } = render(<EventTicket event={event} onBook={vi.fn()} now={now} />);
    const formatted = formatDateTime(event.dateTime);

    expect(container.querySelector('.bg-stock')).toBeInTheDocument();
    expect(container.querySelector('.bg-stub')).toBeInTheDocument();
    expect(container.querySelector('.border-dashed.border-rule')).toBeInTheDocument();

    const heading = screen.getByRole('heading', { name: event.name });
    expect(heading).toHaveClass('font-display', 'text-xl');
    expect(screen.getByText('Concert')).toBeInTheDocument();
    expect(screen.getByText('MUM-201')).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByText(formatted.dateLabel)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(formatted.timezoneName))).toBeInTheDocument();
    expect(screen.getByText('₹1,450.00')).toBeInTheDocument();
    expect(screen.getByText('25 seats left')).toBeInTheDocument();
    const coverImg = screen.getByRole('img', {
      name: `Concert stage visual for ${event.name}`,
    });
    expect(coverImg).toHaveAttribute('src');
    expect(container.textContent).not.toContain('·');
  });

  it('should render Free when ticket price is zero', () => {
    const event = makeEvent({ ticketPrice: 0, category: 'conference', eventCode: 'BLR-FREE-01' });
    render(<EventTicket event={event} onBook={vi.fn()} now={now} />);

    expect(screen.getByText('Conference')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('should render low-stock badge ONLY when seatsAvailable is between 1 and 10 inclusive', () => {
    const { rerender } = render(
      <EventTicket event={makeEvent({ seatsAvailable: 11 })} onBook={vi.fn()} now={now} />,
    );
    expect(screen.queryByText(/Only \d+ left/i)).not.toBeInTheDocument();

    rerender(<EventTicket event={makeEvent({ seatsAvailable: 10 })} onBook={vi.fn()} now={now} />);
    expect(screen.getByText('Only 10 left')).toBeInTheDocument();

    rerender(<EventTicket event={makeEvent({ seatsAvailable: 1 })} onBook={vi.fn()} now={now} />);
    expect(screen.getByText('Only 1 left')).toBeInTheDocument();
    expect(screen.getByText('1 seat left')).toBeInTheDocument();

    rerender(<EventTicket event={makeEvent({ seatsAvailable: 0 })} onBook={vi.fn()} now={now} />);
    expect(screen.queryByText(/Only \d+ left/i)).not.toBeInTheDocument();
  });

  it('should enable Book tickets button for upcoming available events and call onBook with the event', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn();
    const event = makeEvent({ seatsAvailable: 8 });
    render(<EventTicket event={event} onBook={onBook} now={now} />);

    const bookBtn = screen.getByRole('button', { name: 'Book tickets' });
    expect(bookBtn).toBeEnabled();
    await user.click(bookBtn);
    expect(onBook).toHaveBeenCalledTimes(1);
    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('should disable button with Sold out label, title, and aria-label when upcoming and seatsAvailable is 0', () => {
    const event = makeEvent({ seatsAvailable: 0 });
    render(<EventTicket event={event} onBook={vi.fn()} now={now} />);

    const btn = screen.getByRole('button', { name: /sold out/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent('Sold out');
    expect(btn).toHaveAttribute('title');
    expect(btn.getAttribute('title')).toMatch(/sold out|no seats/i);
    expect(btn.getAttribute('aria-label')).toMatch(/sold out/i);
  });

  it('should disable button with Event started label, title, and aria-label when event is in the past', () => {
    const event = makeEvent({ dateTime: '2026-12-19T10:00:00.000Z', seatsAvailable: 12 });
    render(<EventTicket event={event} onBook={vi.fn()} now={now} />);

    const btn = screen.getByRole('button', { name: /event started/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent('Event started');
    expect(btn).toHaveAttribute('title');
    expect(btn.getAttribute('title')).toMatch(/already started/i);
    expect(btn.getAttribute('aria-label')).toMatch(/started/i);
  });

  it('should display custom event imageUrl when provided on event record', () => {
    const event = makeEvent({
      imageUrl: 'https://cdn.example.com/posters/custom-tour.jpg',
    });
    render(<EventTicket event={event} onBook={vi.fn()} now={now} />);

    const coverImg = screen.getByRole('img', {
      name: `Concert stage visual for ${event.name}`,
    });
    expect(coverImg).toHaveAttribute('src', 'https://cdn.example.com/posters/custom-tour.jpg');
  });
});
