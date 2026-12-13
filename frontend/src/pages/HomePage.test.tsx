import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AuthContext, type AuthContextValue } from '../context/authContextStore';
import { HomePage } from './HomePage';

function renderHomePage(isAuthenticated: boolean) {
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
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('HomePage', () => {
  it('should render Sprout/Hum layout bands, category links to /events, and pass axe audit for guests', async () => {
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
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute(
      'href',
      '/events',
    );

    const categoryHrefs = new Set(
      Array.from(container.querySelectorAll('a[href^="/events?category="]')).map((el) =>
        el.getAttribute('href'),
      ),
    );
    expect(categoryHrefs).toEqual(
      new Set([
        '/events?category=concert',
        '/events?category=conference',
        '/events?category=sports',
        '/events?category=theatre',
      ]),
    );

    expect(screen.queryByText('Live INR pricing')).not.toBeInTheDocument();
    expect(screen.queryByText('Zero overselling')).not.toBeInTheDocument();
    expect(screen.queryByText('Instant void release')).not.toBeInTheDocument();
    expect(screen.queryByText('Local timezone display')).not.toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should update interactive tile card when switching category and stepping seats', async () => {
    const user = userEvent.setup();
    renderHomePage(false);

    expect(screen.getByRole('heading', { level: 2, name: 'NH7 Weekender Stage' })).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: 'Conference' }));
    expect(screen.getByRole('heading', { level: 2, name: 'React India Summit' })).toBeInTheDocument();
    expect(screen.getByText('Total for 1 ticket')).toBeInTheDocument();
  });

  it('should switch four booking moments smoothly in both left card and right text via tabs, scroll progression, and dark band tiers', async () => {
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

    // Simulate desktop scroll across Band 2 (#four-moments) toward Step 2 (~1/3 of track)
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
