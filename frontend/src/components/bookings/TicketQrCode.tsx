import { useMemo } from 'react';
import type { BookingWithEvent } from '../../types/api';
import { buildTicketQrPayload, generateQrMatrix } from '../../utils/ticketPass';

export interface TicketQrCodeProps {
  booking: BookingWithEvent;
  holderName?: string;
  size?: number;
  darkSurface?: boolean;
}

/**
 * High-contrast scannable entry QR code rendered on a clean white quiet-zone plate.
 */
export function TicketQrCode({
  booking,
  holderName,
  size = 152,
  darkSurface = false,
}: TicketQrCodeProps) {
  const isCancelled = booking.status === 'cancelled';

  const qrMatrix = useMemo(() => {
    const payload = buildTicketQrPayload(booking, holderName);
    return generateQrMatrix(payload);
  }, [booking, holderName]);

  const viewBox = `-2 -2 ${qrMatrix.size + 4} ${qrMatrix.size + 4}`;
  const refColorClass = darkSurface ? 'ios-wallet-card-muted' : 'text-muted';

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="qr-quiet-plate relative inline-flex items-center justify-center rounded-stock p-2.5">
        <svg
          width={size}
          height={size}
          viewBox={viewBox}
          role="img"
          aria-label={`Entry QR code for ${booking.event.name}, booking reference ${booking.id}`}
          className="block"
        >
          <rect
            x={-2}
            y={-2}
            width={qrMatrix.size + 4}
            height={qrMatrix.size + 4}
            fill="var(--color-qr-plate)"
          />
          <path
            d={qrMatrix.path}
            fill="var(--color-qr-ink)"
            fillOpacity={isCancelled ? 0.25 : 1}
          />
        </svg>

        {isCancelled ? (
          <span className="pointer-events-none absolute rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-1 text-xs font-semibold text-cancelled shadow-card">
            Void
          </span>
        ) : null}
      </div>

      <div className="space-y-0.5">
        <p className={`tabular-nums text-xs font-semibold ${refColorClass}`}>
          Ref: {booking.id}
        </p>
        <p className={`text-xs ${refColorClass}`}>
          {isCancelled ? 'Entry disabled after cancellation' : 'Scan QR code at venue entrance'}
        </p>
      </div>
    </div>
  );
}
