import { Check, Download, Ticket } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../hooks/useToast';
import type { BookingWithEvent } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime } from '../../utils/datetime';
import {
  downloadOfflinePass,
  isSavedInWallet,
  markSavedInWallet,
} from '../../utils/ticketPass';
import { Button } from '../ui/Button';
import { TicketQrCode } from './TicketQrCode';

/**
 * Multi-card Apple Wallet emblem icon rendered inside Wallet buttons and sheet headers.
 */
export function AppleWalletIcon({ className = 'h-6 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="32" height="24" rx="5" fill="#2A2F38" />
      <rect x="4" y="4" width="28" height="7" rx="3" fill="#46A7F8" />
      <rect x="4" y="7.5" width="28" height="7" rx="3" fill="#F7D21A" />
      <rect x="4" y="11" width="28" height="7" rx="3" fill="#52D17C" />
      <rect x="4" y="14.5" width="28" height="9.5" rx="3" fill="#FF6B57" />
      <path
        d="M2 14h10.2c1.2 0 2.2.8 2.7 1.8a3.4 3.4 0 0 0 6.2 0c.5-1 1.5-1.8 2.7-1.8H34v7a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5v-7z"
        fill="#1E232B"
      />
    </svg>
  );
}

export interface IosWalletSheetProps {
  booking: BookingWithEvent;
  holderName?: string;
  onBack: () => void;
  onClose: () => void;
  onAdded?: () => void;
}

/**
 * Authentic iOS PKAddPassesViewController-style interactive Apple Wallet preview sheet.
 */
export function IosWalletSheet({
  booking,
  holderName,
  onBack,
  onClose,
  onAdded,
}: IosWalletSheetProps) {
  const { showToast } = useToast();
  const [added, setAdded] = useState(() => isSavedInWallet(booking.id));

  const eventFormatted = formatDateTime(booking.event.dateTime);
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;
  const totalLabel = formatINR(booking.totalPrice);
  const displayHolder = holderName?.trim() || 'Box Office Guest';

  const handleAddPass = () => {
    markSavedInWallet(booking.id);
    setAdded(true);
    onAdded?.();
    showToast('Ticket added to Wallet', 'success');
  };

  return (
    <div className="animate-wallet-pass space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center rounded-control px-2.5 py-1.5 text-sm font-semibold text-accent-2 hover:bg-stub focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Back
        </button>

        <div className="flex items-center gap-2">
          <AppleWalletIcon className="h-5 w-6" />
          <span className="text-sm font-semibold text-ink">Apple Wallet</span>
        </div>

        {added ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-control px-3 py-1.5 text-sm font-semibold text-accent-2 hover:bg-stub focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Done
          </button>
        ) : (
          <button
            type="button"
            onClick={handleAddPass}
            className="ios-wallet-add-pill inline-flex min-h-[44px] items-center rounded-full px-4 py-1.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Add
          </button>
        )}
      </div>

      <div className="ios-wallet-card relative overflow-hidden rounded-ticket">
        <div className="h-2 w-full bg-accent" aria-hidden="true" />

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-accent-ink">
                <Ticket className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-sm font-semibold">Box Office</span>
            </div>
            <span className="ios-wallet-card-muted tabular-nums text-xs font-semibold">
              {booking.event.eventCode}
            </span>
          </div>

          <div>
            <p className="ios-wallet-card-muted text-xs">Event pass</p>
            <h3 className="mt-0.5 font-display text-xl font-semibold">
              {booking.event.name}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t ios-wallet-card-rule pt-3 text-sm">
            <div>
              <p className="ios-wallet-card-muted text-xs">Starts</p>
              <p className="mt-0.5 tabular-nums font-semibold">{eventFormatted.dateLabel}</p>
              <p className="ios-wallet-card-muted tabular-nums text-xs">
                {eventFormatted.timeLabel}
              </p>
            </div>
            <div>
              <p className="ios-wallet-card-muted text-xs">Venue</p>
              <p className="mt-0.5 font-semibold">{booking.event.venue}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t ios-wallet-card-rule pt-3 text-sm">
            <div>
              <p className="ios-wallet-card-muted text-xs">Admit</p>
              <p className="mt-0.5 tabular-nums font-semibold">{ticketLabel}</p>
            </div>
            <div>
              <p className="ios-wallet-card-muted text-xs">Total</p>
              <p className="mt-0.5 tabular-nums font-semibold">{totalLabel}</p>
            </div>
            <div>
              <p className="ios-wallet-card-muted text-xs">Holder</p>
              <p className="mt-0.5 truncate font-semibold">{displayHolder}</p>
            </div>
          </div>
        </div>

        <div className="relative border-t border-dashed ios-wallet-card-rule px-5 pb-5 pt-5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-stock"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-stock"
          />

          <TicketQrCode booking={booking} holderName={holderName} size={136} darkSurface />
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        {added ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border bg-confirmed-bg px-3.5 py-1 text-xs font-semibold text-confirmed">
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Added to Wallet</span>
          </div>
        ) : (
          <p className="text-xs text-muted">
            Tap Add to save this pass to your browser Wallet preview or download it offline.
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="secondary" onClick={onBack}>
          Back to ticket
        </Button>
        <Button
          variant="primary"
          onClick={() => downloadOfflinePass(booking, holderName)}
          className="inline-flex items-center gap-2"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download pass</span>
        </Button>
      </div>
    </div>
  );
}
