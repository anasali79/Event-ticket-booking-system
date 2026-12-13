import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Input } from './Input';
import { Modal } from './Modal';
import { ToastProvider } from './Toast';
import { useToast } from '../../hooks/useToast';

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open modal
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Confirm action">
        <button type="button">First control</button>
        <button type="button" onClick={() => setOpen(false)}>
          Second control
        </button>
      </Modal>
    </div>
  );
}

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast('Tickets booked', 'success')}>
      Trigger toast
    </button>
  );
}

describe('UI Kit primitives', () => {
  it('Button should disable interaction and render spinner when loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button loading onClick={onClick}>
        Book tickets
      </Button>,
    );

    const btn = screen.getByRole('button', { name: /book tickets/i });
    expect(btn).toBeDisabled();
    expect(screen.getByRole('status')).toBeInTheDocument();
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('Input should associate label with field and link error message via aria-describedby', () => {
    render(<Input label="Event code" error="Event code is required" />);

    const input = screen.getByLabelText('Event code');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Event code is required');
  });

  it('Modal should trap Tab focus, close on Escape or backdrop click, and restore trigger focus', async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Confirm action' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    // Focus moves inside modal; Tab cycles from last focusable control back to first.
    const secondBtn = screen.getByRole('button', { name: 'Second control' });
    secondBtn.focus();
    await user.tab();
    const closeBtn = screen.getByRole('button', { name: /close dialog/i });
    expect(closeBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.click(screen.getByTestId('modal-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ToastProvider should render accessible live feedback when showToast is called', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Trigger toast' }));
    expect(screen.getByText('Tickets booked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toHaveClass('h-11', 'w-11');
  });
});
