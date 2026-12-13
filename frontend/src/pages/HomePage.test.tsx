import { render, screen } from '@testing-library/react';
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

  it('should switch four booking moments and dark band pass tiers interactively', async () => {
    const user = userEvent.setup();
    renderHomePage(false);

    expect(screen.getByText('Step 1 of 4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next moment' }));
    expect(screen.getByText('Step 4 of 4')).toBeInTheDocument();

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
