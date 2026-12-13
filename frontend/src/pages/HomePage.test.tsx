import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as eventsApi from '../api/events';
import { ToastProvider } from '../components/ui/Toast';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import type { Event } from '../types/api';
import { HomePage } from './HomePage';

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'NH7-PUNE26',
    name: 'NH7 Weekender Live',
    venue: 'Mahalaxmi Lawns, Pune',
    category: 'concert',
    dateTime: '2026-12-24T13:30:00.000Z',
    ticketPrice: 2499,
    seatsAvailable: 18,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderHomePage(
  isAuthenticated: boolean,
  initialEntry = '/',
  now = new Date('2026-12-19T05:00:00.000Z'),
) {
  const authValue: AuthContextValue = {
    user: isAuthenticated
      ? {
          id: 'u-1',
          name: 'Anas Ali',
          email: 'anas@example.com',
          role: 'user',
          createdAt: '2026-12-20T10:00:00.000Z',
        }
      : null,
    token: isAuthenticated ? 'tok-1' : null,
    isAuthenticated,
    isAdmin: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  };

  return render(
    <ToastProvider>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/" element={<HomePage now={now} />} />
            <Route path="/login" element={<div>Login Page Target</div>} />
            <Route path="/events" element={<div>Events Page Target</div>} />
            <Route path="/register" element={<div>Register Page Target</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ToastProvider>,
  );
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should render Sprout/Hum bands, live 4-column events catalogue with cover artwork and filters, and pass axe audit for guests', async () => {
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([
      makeEvent({ id: 'evt-1', name: 'NH7 Weekender Live', category: 'concert' }),
      makeEvent({
        id: 'evt-2',
        eventCode: 'REACT-26',
        name: 'React India Summit',
        venue: 'Nehru Centre, Mumbai',
        category: 'conference',
      }),
    ]);

    const { container } = renderHomePage(false);

    expect(document.title).toBe('Home | Box Office');
    expect(
      screen.getByRole('heading', { level: 1, name: /pick a show\.\s*lock your seat\./i }),
    ).toBeInTheDocument();

    expect(screen.getAllByRole('link', { name: 'Create account' })[0]).toHaveAttribute(
      'href',
      '/register',
    );
    expect(screen.getByRole('link', { name: 'See a booking' })).toHaveAttribute(
      'href',
      '#four-moments',
    );
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');

    await waitFor(() => {
      expect(screen.getByText('2 events')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { level: 3, name: 'NH7 Weekender Live' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'React India Summit' })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Concert stage visual for NH7 Weekender Live' }),
    ).toBeInTheDocument();

    const grid = container.querySelector('[aria-label="Events programme"]');
    expect(grid).toHaveClass('grid-cols-1', 'sm:grid-cols-2', 'lg:grid-cols-4');

    expect(screen.queryByText('Live INR pricing')).not.toBeInTheDocument();
    expect(screen.queryByText('Zero overselling')).not.toBeInTheDocument();
    expect(screen.queryByText('Instant void release')).not.toBeInTheDocument();
    expect(screen.queryByText('Local timezone display')).not.toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should filter live events on HomePage when category or day presets are clicked and prompt guests to sign in on Book', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([makeEvent({ name: 'NH7 Concert Show' })]);
    const searchSpy = vi
      .spyOn(eventsApi, 'searchEventsApi')
      .mockResolvedValue([makeEvent({ id: 'evt-sports', name: 'Bengaluru Derby', category: 'sports' })]);

    const { unmount } = renderHomePage(false);

    await screen.findByRole('heading', { level: 3, name: 'NH7 Concert Show' });
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));
    expect(screen.getByText('Login Page Target')).toBeInTheDocument();
    unmount();

    // Verify category filtering calls searchEventsApi cleanly when signed in
    vi.restoreAllMocks();
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([makeEvent({ name: 'NH7 Concert Show' })]);
    const searchMock = vi
      .spyOn(eventsApi, 'searchEventsApi')
      .mockResolvedValue([makeEvent({ id: 'evt-sports', name: 'Bengaluru Derby', category: 'sports' })]);

    renderHomePage(true);
    await screen.findByRole('heading', { level: 3, name: 'NH7 Concert Show' });
    const filterForm = screen.getByRole('form', { name: 'Filter events' });
    await user.click(within(filterForm).getByRole('button', { name: 'Sports' }));

    await waitFor(() => {
      expect(searchMock).toHaveBeenCalledWith({ category: 'sports' });
    });
    expect(await screen.findByRole('heading', { level: 3, name: 'Bengaluru Derby' })).toBeInTheDocument();
    expect(searchSpy).toBeDefined();
  });

  it('should update interactive tile card when switching category and stepping seats', async () => {
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);
    const user = userEvent.setup();
    renderHomePage(false);

    expect(
      screen.getByRole('heading', { level: 2, name: 'NH7 Weekender Stage' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Total for 2 tickets')).toBeInTheDocument();

    const increaseBtn = screen.getByRole('button', { name: /increase sample ticket count/i });
    const decreaseBtn = screen.getByRole('button', { name: /decrease sample ticket count/i });

    await user.click(increaseBtn);
    expect(screen.getByText('Total for 3 tickets')).toBeInTheDocument();
    expect(screen.getByText('₹7,497.00')).toBeInTheDocument();

    await user.click(decreaseBtn);
    await user.click(decreaseBtn);
    expect(screen.getByText('Total for 1 ticket')).toBeInTheDocument();
    expect(decreaseBtn).toBeDisabled();

    await user.click(screen.getAllByRole('button', { name: 'Conference' })[0]!);
    expect(
      screen.getByRole('heading', { level: 2, name: 'React India Summit' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Total for 1 ticket')).toBeInTheDocument();
  });

  it('should switch four booking moments smoothly in both left card and right text via tabs, scroll progression, and dark band tiers', async () => {
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);
    const user = userEvent.setup();
    const { container } = renderHomePage(false);

    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    const rightFirst = screen.getByText('Search the programme').closest('[aria-hidden]');
    const rightSecond = screen.getByText('Lock available seats').closest('[aria-hidden]');
    const leftFirst = screen.getByText('18 seats available').closest('[aria-hidden]');
    const leftSecond = screen.getByText('₹4,998.00 locked').closest('[aria-hidden]');

    expect(rightFirst).toHaveAttribute('aria-hidden', 'false');
    expect(leftFirst).toHaveAttribute('aria-hidden', 'false');
    expect(rightSecond).toHaveAttribute('aria-hidden', 'true');
    expect(leftSecond).toHaveAttribute('aria-hidden', 'true');

    const section = container.querySelector('#four-moments') as HTMLElement;
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(section, 'offsetHeight', { value: 2000, configurable: true });
    section.getBoundingClientRect = () =>
      ({
        top: -400,
        bottom: 1600,
        height: 2000,
        width: 1280,
        left: 0,
        right: 1280,
        x: 0,
        y: -400,
        toJSON: () => ({}),
      }) as DOMRect;

    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    await waitFor(() => {
      expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    });
    expect(rightFirst).toHaveAttribute('aria-hidden', 'true');
    expect(rightSecond).toHaveAttribute('aria-hidden', 'false');
    expect(leftFirst).toHaveAttribute('aria-hidden', 'true');
    expect(leftSecond).toHaveAttribute('aria-hidden', 'false');

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => {
      expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Next moment' }));
    await waitFor(() => {
      expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Live music' }));
    expect(screen.getByText('From ₹600 seats')).toBeInTheDocument();
  });

  it('should render authenticated CTAs to /events and /my-bookings when signed in', () => {
    vi.spyOn(eventsApi, 'listEventsApi').mockResolvedValue([]);
    renderHomePage(true);

    expect(screen.getAllByRole('link', { name: 'Browse events' })[0]).toHaveAttribute(
      'href',
      '/events',
    );
    expect(screen.getAllByRole('link', { name: 'My bookings' })[0]).toHaveAttribute(
      'href',
      '/my-bookings',
    );
    expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument();
  });
});
