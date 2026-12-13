import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { SearchFilters } from './SearchFilters';

function setupFakeTimerUser() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('jest', {
    advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms),
  });
  return userEvent.setup({ delay: null });
}

describe('SearchFilters', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('should debounce text and numeric inputs by 300ms and omit empty fields', async () => {
    const user = setupFakeTimerUser();
    const onChange = vi.fn();

    render(<SearchFilters filters={{}} onChange={onChange} />);

    await user.type(screen.getByLabelText(/event name/i), 'Jazz');
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ name: 'Jazz' });

    await user.type(screen.getByLabelText(/venue/i), 'Mumbai');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onChange).toHaveBeenLastCalledWith({ name: 'Jazz', venue: 'Mumbai' });
  });

  it('should update category and date selects cleanly without losing pending text input', async () => {
    const user = setupFakeTimerUser();
    const onChange = vi.fn();

    render(<SearchFilters filters={{}} onChange={onChange} />);

    await user.type(screen.getByLabelText(/event name/i), 'Symphony');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');

    expect(onChange).toHaveBeenCalledWith({ name: 'Symphony', category: 'concert' });
  });

  it('should display inline role="alert" error and block callback on minPrice > maxPrice, startDate > endDate, or negative price', async () => {
    const user = setupFakeTimerUser();
    const onChange = vi.fn();

    render(<SearchFilters filters={{}} onChange={onChange} />);

    await user.type(screen.getByLabelText(/min price/i), '-50');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/negative/i);
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    onChange.mockClear();

    await user.type(screen.getByLabelText(/min price/i), '2000');
    await user.type(screen.getByLabelText(/max price/i), '1000');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/minimum price/i);
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    await user.type(screen.getByLabelText(/start date/i), '2026-12-28');
    onChange.mockClear();

    await user.type(screen.getByLabelText(/end date/i), '2026-12-20');
    expect(screen.getByRole('alert')).toHaveTextContent(/start date/i);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should render active-filter chips with 44px remove buttons, omit decorative input icons, pass axe audit, and clear all', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { container } = render(
      <SearchFilters
        filters={{ name: 'Comedy', category: 'theatre', minPrice: '500' }}
        onChange={onChange}
      />,
    );

    const nameInput = screen.getByLabelText(/event name/i);
    expect(nameInput.parentElement?.querySelector('svg')).toBeNull();

    expect(screen.getByText(/Name: Comedy/i)).toBeInTheDocument();
    expect(screen.getByText(/Category: Theatre/i)).toBeInTheDocument();
    expect(screen.getByText(/Min price: ₹500/i)).toBeInTheDocument();

    const removeBtn = screen.getByRole('button', { name: 'Remove filter: Comedy' });
    expect(removeBtn).toHaveClass('h-11', 'w-11');

    const results = await axe(container);
    expect(results).toHaveNoViolations();

    await user.click(removeBtn);
    expect(onChange).toHaveBeenCalledWith({ category: 'theatre', minPrice: '500' });

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(onChange).toHaveBeenLastCalledWith({});
  });

  it('should support quick category/day presets and interactive iOS calendar dialog with axe compliance', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { container } = render(<SearchFilters filters={{}} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Sports' }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'sports' });

    await user.click(screen.getByRole('button', { name: 'Today' }));
    const todayCall = onChange.mock.calls.at(-1)?.[0] as { startDate?: string; endDate?: string };
    expect(todayCall.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayCall.endDate).toBe(todayCall.startDate);

    await user.click(screen.getByRole('button', { name: 'All days' }));
    expect(onChange).toHaveBeenLastCalledWith({ category: 'sports' });

    await user.click(screen.getByRole('button', { name: 'From calendar' }));
    const calendarDialog = screen.getByRole('dialog', { name: 'Start date calendar' });
    expect(calendarDialog).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Start date calendar' })).not.toBeInTheDocument();
  });
});
