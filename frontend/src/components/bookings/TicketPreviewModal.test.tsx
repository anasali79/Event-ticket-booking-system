import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ToastProvider } from '../ui/Toast';
import type { BookingWithEvent } from '../../types/api';
import { formatDateTime } from '../../utils/datetime';
import { isSavedInWallet } from '../../utils/ticketPass';
import { TicketPreviewModal } from './TicketPreviewModal';

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-preview-99',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    pricePerTicket: 1450,
    totalPrice: 2900,
    bookedAt: '2026-12-12T08:45:00.000Z',
    status: 'confirmed',
    canCancel: true,
    event: {
      id: 'evt-1',
      eventCode: 'MUM-201',
      name: 'Prateek Kuhad Silhouettes Tour',
      venue: 'NCPA Jamshed Bhabha, Mumbai',
      dateTime: '2026-12-22T14:00:00.000Z',
    },
    ...overrides,
  };
}

function renderModal(
  booking: BookingWithEvent | null,
  options: {
    holderName?: string;
    onClose?: () => void;
    onCancelRequest?: (booking: BookingWithEvent) => void;
    now?: Date;
  } = {},
) {
  return render(
    <ToastProvider>
      <TicketPreviewModal
        booking={booking}
        holderName={options.holderName}
        onClose={options.onClose ?? vi.fn()}
        onCancelRequest={options.onCancelRequest}
        now={options.now ?? new Date('2026-12-19T10:00:00.000Z')}
      />
    </ToastProvider>,
  );
}

describe('TicketPreviewModal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should render nothing when booking is null', () => {
    renderModal(null);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should display booking pass details, scannable entry QR code, Add to Apple Wallet button, and pass axe audit', async () => {
    const booking = makeBooking();
    const { container } = renderModal(booking, { holderName: 'Anas Ali' });

    const dialog = screen.getByRole('dialog', { name: 'Ticket preview' });
    expect(dialog).toBeInTheDocument();

    const eventFormatted = formatDateTime(booking.event.dateTime);
    expect(within(dialog).getByText('Confirmed')).toBeInTheDocument();
    expect(within(dialog).getByText('MUM-201')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { level: 3, name: booking.event.name })).toBeInTheDocument();
    expect(within(dialog).getByText(booking.event.venue)).toBeInTheDocument();
    expect(within(dialog).getByText(eventFormatted.fullLabel.replace(/\s+/g, ' '))).toBeInTheDocument();
    expect(within(dialog).getByText('Anas Ali')).toBeInTheDocument();
    expect(within(dialog).getByText('2 tickets')).toBeInTheDocument();
    expect(within(dialog).getByText('₹2,900.00')).toBeInTheDocument();
    expect(within(dialog).getByText(/Ref: bk-preview-99/)).toBeInTheDocument();

    const qrImg = within(dialog).getByRole('img', {
      name: /entry qr code for prateek kuhad silhouettes tour/i,
    });
    expect(qrImg).toBeInTheDocument();
    expect(qrImg.querySelector('path')).toHaveAttribute('d', expect.stringMatching(/^M/));

    expect(within(dialog).getByRole('button', { name: /add to apple wallet/i })).toBeEnabled();
    expect(within(dialog).getByRole('button', { name: /download pass/i })).toBeEnabled();

    expect(dialog.textContent).not.toContain('·');
    expect(dialog.textContent).not.toContain('→');
    expect(dialog.textContent).not.toContain('->');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should render Void overlay and hide Add to Apple Wallet when booking is cancelled', async () => {
    const booking = makeBooking({
      id: 'bk-void-1',
      status: 'cancelled',
      canCancel: false,
      cancelledAt: '2026-12-16T09:00:00.000Z',
    });

    const { container } = renderModal(booking);
    const dialog = screen.getByRole('dialog', { name: 'Ticket preview' });

    expect(within(dialog).getByText('Cancelled')).toBeInTheDocument();
    expect(within(dialog).getByText('Void')).toBeInTheDocument();
    expect(within(dialog).getByText(/entry disabled after cancellation/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /add to apple wallet/i })).not.toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should open iOS Apple Wallet preview sheet, allow adding pass to Wallet, allow going back, and pass axe audit', async () => {
    const user = userEvent.setup();
    const booking = makeBooking();

    const { container } = renderModal(booking, { holderName: 'Anas Ali' });

    await user.click(screen.getByRole('button', { name: /add to apple wallet/i }));

    const walletDialog = screen.getByRole('dialog', { name: 'Add to Apple Wallet' });
    expect(within(walletDialog).getByText('Apple Wallet')).toBeInTheDocument();
    expect(within(walletDialog).getByRole('button', { name: 'Add' })).toBeEnabled();
    expect(within(walletDialog).getByRole('button', { name: 'Back' })).toBeEnabled();
    expect(within(walletDialog).getByText(booking.event.name)).toBeInTheDocument();
    expect(
      within(walletDialog).getByRole('img', { name: /entry qr code for prateek kuhad/i }),
    ).toBeInTheDocument();

    const sheetAxe = await axe(container);
    expect(sheetAxe).toHaveNoViolations();

    await user.click(within(walletDialog).getByRole('button', { name: 'Add' }));

    expect(isSavedInWallet('bk-preview-99')).toBe(true);
    expect(within(walletDialog).getByText('Added to Wallet')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ticket added to Wallet');

    await user.click(within(walletDialog).getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Ticket preview' })).toBeInTheDocument();
    expect(screen.getByText(/in apple wallet/i)).toBeInTheDocument();
  });

  it('should close when Escape is pressed and trigger offline pass download on Download pass click', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn(() => 'blob:pass');
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlMock, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlMock, configurable: true });
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      renderModal(makeBooking(), { onClose });

      await user.click(screen.getByRole('button', { name: /download pass/i }));
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:pass');

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { value: origCreate, configurable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: origRevoke, configurable: true });
    }
  });
});
