import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchFilters } from './SearchFilters';

describe('SearchFilters', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should debounce text and numeric inputs by 300ms and omit empty fields', async () => {
    vi.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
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
    vi.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onChange = vi.fn();

    render(<SearchFilters filters={{}} onChange={onChange} />);

    await user.type(screen.getByLabelText(/event name/i), 'Symphony');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');

    expect(onChange).toHaveBeenCalledWith({ name: 'Symphony', category: 'concert' });
  });

  it('should display inline role="alert" error and block callback on minPrice > maxPrice, startDate > endDate, or negative price', async () => {
    vi.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onChange = vi.fn();

    const { rerender } = render(<SearchFilters filters={{}} onChange={onChange} />);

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

    rerender(<SearchFilters filters={{}} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    onChange.mockClear();

    await user.type(screen.getByLabelText(/start date/i), '2026-12-28');
    await user.type(screen.getByLabelText(/end date/i), '2026-12-20');
    expect(screen.getByRole('alert')).toHaveTextContent(/start date/i);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should render active-filter chips with remove buttons and clear all via Clear filters', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SearchFilters
        filters={{ name: 'Comedy', category: 'theatre', minPrice: '500' }}
        onChange={onChange}
      />,
    );

    expect(screen.getByText(/Name: Comedy/i)).toBeInTheDocument();
    expect(screen.getByText(/Category: Theatre/i)).toBeInTheDocument();
    expect(screen.getByText(/Min price: ₹500/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /remove event name filter/i }));
    expect(onChange).toHaveBeenCalledWith({ category: 'theatre', minPrice: '500' });

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(onChange).toHaveBeenLastCalledWith({});
  });
});
