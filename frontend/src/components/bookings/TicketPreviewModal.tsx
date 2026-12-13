import { Check, Download } from 'lucide-react';
import { useState } from 'react';
import type { BookingWithEvent } from '../../types/api';
import { formatINR } from '../../utils/currency';
import { formatDateTime, isPast } from '../../utils/datetime';
import { downloadOfflinePass, isSavedInWallet } from '../../utils/ticketPass';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { AppleWalletIcon, IosWalletSheet } from './IosWalletSheet';
import { TicketQrCode } from './TicketQrCode';

export interface TicketPreviewModalProps {
  booking: BookingWithEvent | null;
  holderName?: string;
  onClose: () => void;
  onCancelRequest?: (booking: BookingWithEvent) => void;
  now?: Date;
}

interface TicketPreviewContentProps {
  booking: BookingWithEvent;
  holderName?: string;
  showWalletSheet: boolean;
  onOpenWalletSheet: () => void;
  onCloseWalletSheet: () => void;
  onClose: () => void;
  onCancelRequest?: (booking: BookingWithEvent) => void;
  now: Date;
}

function TicketPreviewContent({
  booking,
  holderName,
  showWalletSheet,
  onOpenWalletSheet,
  onCloseWalletSheet,
  onClose,
  onCancelRequest,
  now,
}: TicketPreviewContentProps) {
  const [inWallet, setInWallet] = useState(() => isSavedInWallet(booking.id));

  if (showWalletSheet && booking.status !== 'cancelled') {
    return (
      <IosWalletSheet
        booking={booking}
        holderName={holderName}
        onBack={onCloseWalletSheet}
        onClose={onClose}
        onAdded={() => setInWallet(true)}
      />
    );
  }

  const eventFormatted = formatDateTime(booking.event.dateTime);
  const bookedFormatted = formatDateTime(booking.bookedAt);
  const cancelledFormatted = booking.cancelledAt ? formatDateTime(booking.cancelledAt) : null;

  const isCancelled = booking.status === 'cancelled';
  const hasStarted = isPast(booking.event.dateTime, now);
  const isCancellable = !isCancelled && booking.canCancel && !hasStarted;
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;

  return (
    <div className="space-y-5">
      <div className="hum-surface overflow-hidden rounded-ticket border border-rule">
        <div className="bg-stock p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {isCancelled ? (
              <Badge tone="cancelled">Cancelled</Badge>
            ) : (
              <Badge tone="confirmed">Confirmed</Badge>
            )}
            <span className="tabular-nums text-sm font-semibold text-ink">
              {booking.event.eventCode}
            </span>
          </div>

          <h3 className="mt-2.5 font-display text-xl font-semibold text-ink">
            {booking.event.name}
          </h3>

          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Venue:</dt>
              <dd className="min-w-0 text-ink">{booking.event.venue}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Event:</dt>
              <dd className="tabular-nums text-ink">{eventFormatted.fullLabel}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted">Booked:</dt>
              <dd className="tabular-nums text-ink">{bookedFormatted.fullLabel}</dd>
            </div>
            {holderName?.trim() ? (
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Holder:</dt>
                <dd className="min-w-0 font-semibold text-ink">{holderName.trim()}</dd>
              </div>
            ) : null}
            {cancelledFormatted ? (
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted">Cancelled:</dt>
                <dd className="tabular-nums text-cancelled">{cancelledFormatted.fullLabel}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-rule pt-3">
            <div>
              <p className="tabular-nums text-sm font-semibold text-ink">{ticketLabel}</p>
              <p className="tabular-nums text-xs text-muted">
                {formatINR(booking.pricePerTicket)} each
              </p>
            </div>
            <p className="tabular-nums text-lg font-semibold text-ink">
              {formatINR(booking.totalPrice)}
            </p>
          </div>
        </div>

        <div className="relative border-t border-dashed border-rule bg-stub px-5 py-5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-2 -top-2 h-4 w-4 rounded-full border border-rule bg-stock"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -top-2 h-4 w-4 rounded-full border border-rule bg-stock"
          />

          <TicketQrCode booking={booking} holderName={holderName} size={152} />
        </div>
      </div>

      <div className="space-y-3 border-t border-rule pt-4">
        {!isCancelled ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onOpenWalletSheet}
              className="ios-wallet-trigger inline-flex min-h-[48px] flex-1 items-center justify-center gap-3 whitespace-nowrap px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <AppleWalletIcon className="h-6 w-8 shrink-0" />
              <span>Add to Apple Wallet</span>
            </button>

            <Button
              variant="secondary"
              onClick={() => downloadOfflinePass(booking, holderName)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download pass</span>
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button
              variant="secondary"
              onClick={() => downloadOfflinePass(booking, holderName)}
              className="inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download pass</span>
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isCancellable && onCancelRequest ? (
              <Button
                variant="danger"
                onClick={() => {
                  onClose();
                  onCancelRequest(booking);
                }}
              >
                Cancel booking
              </Button>
            ) : (
              <span className="text-xs text-muted">
                {isCancelled ? 'Booking void' : hasStarted ? 'Event started' : 'Admission active'}
              </span>
            )}
            {inWallet && !isCancelled ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-xs font-semibold text-confirmed">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In Apple Wallet</span>
              </span>
            ) : null}
          </div>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Modal previewing an individual digital admission pass with scannable entry QR code and iOS Wallet pass sheet.
 */
export function TicketPreviewModal({
  booking,
  holderName,
  onClose,
  onCancelRequest,
  now = new Date(),
}: TicketPreviewModalProps) {
  const [walletOpenForId, setWalletOpenForId] = useState<string | null>(null);
  const showWalletSheet = booking !== null && walletOpenForId === booking.id;

  const handleClose = () => {
    setWalletOpenForId(null);
    onClose();
  };

  return (
    <Modal
      isOpen={booking !== null}
      onClose={handleClose}
      title={showWalletSheet ? 'Add to Apple Wallet' : 'Ticket preview'}
    >
      {booking ? (
        <TicketPreviewContent
          key={booking.id}
          booking={booking}
          holderName={holderName}
          showWalletSheet={showWalletSheet}
          onOpenWalletSheet={() => setWalletOpenForId(booking.id)}
          onCloseWalletSheet={() => setWalletOpenForId(null)}
          onClose={handleClose}
          onCancelRequest={onCancelRequest}
          now={now}
        />
      ) : null}
    </Modal>
  );
}
