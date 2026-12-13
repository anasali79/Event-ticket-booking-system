import { X } from 'lucide-react';
import { useCallback, useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingTicket } from '../components/bookings/BookingTicket';
import { CancelBookingModal } from '../components/bookings/CancelBookingModal';
import { TicketPreviewModal } from '../components/bookings/TicketPreviewModal';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { AuthContext } from '../context/authContextStore';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useMyBookings } from '../hooks/useMyBookings';
import { useToast } from '../hooks/useToast';
import type { BookingStatus, BookingWithEvent } from '../types/api';

type BookingFilter = 'all' | BookingStatus;

export interface MyBookingsPageProps {
  now?: Date;
}

function BookingsSkeletonList() {
  return (
    <div aria-busy="true" aria-label="Loading bookings" className="flex flex-col gap-4">
      {[0, 1, 2].map((slot) => (
        <div
          key={slot}
          className="hum-surface flex flex-col gap-3 rounded-ticket border border-rule p-5 sm:flex-row"
        >
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/5" />
          </div>
          <div className="space-y-3 sm:w-56">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MyBookingsPage({ now }: MyBookingsPageProps) {
  useDocumentTitle('My bookings');
  const auth = useContext(AuthContext);
  const { showToast } = useToast();
  const { bookings, isLoading, error, cancellingId, retry, cancelBooking } = useMyBookings();

  const [filter, setFilter] = useState<BookingFilter>('all');
  const [previewTargetId, setPreviewTargetId] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const confirmedCount = useMemo(
    () => bookings.filter((item) => item.status === 'confirmed').length,
    [bookings],
  );
  const cancelledCount = useMemo(
    () => bookings.filter((item) => item.status === 'cancelled').length,
    [bookings],
  );

  const filteredBookings = useMemo(() => {
    if (filter === 'all') {
      return bookings;
    }
    return bookings.filter((item) => item.status === filter);
  }, [bookings, filter]);

  const previewTarget = useMemo(() => {
    if (!previewTargetId) {
      return null;
    }
    return bookings.find((item) => item.id === previewTargetId) ?? null;
  }, [bookings, previewTargetId]);

  const cancelTarget = useMemo(() => {
    if (!cancelTargetId) {
      return null;
    }
    return bookings.find((item) => item.id === cancelTargetId) ?? null;
  }, [bookings, cancelTargetId]);

  const handleOpenPreview = useCallback((booking: BookingWithEvent) => {
    setPreviewTargetId(booking.id);
  }, []);

  const handleClosePreview = useCallback(() => {
    setPreviewTargetId(null);
  }, []);

  const handleOpenCancel = useCallback((booking: BookingWithEvent) => {
    setCancelTargetId(booking.id);
    setModalError(null);
    setBannerError(null);
  }, []);

  const handleCloseCancel = useCallback(() => {
    setCancelTargetId(null);
    setModalError(null);
  }, []);

  const handleConfirmCancel = useCallback(async () => {
    if (!cancelTargetId) {
      return;
    }

    setModalError(null);
    const result = await cancelBooking(cancelTargetId);
    if (result.ok) {
      setCancelTargetId(null);
      showToast('Booking cancelled', 'success');
      return;
    }

    if (result.staleConflict) {
      setCancelTargetId(null);
      setBannerError(result.message);
      return;
    }

    if (result.message) {
      setModalError(result.message);
    }
  }, [cancelTargetId, cancelBooking, showToast]);

  const filterChips = [
    { value: 'all', label: `All (${bookings.length})` },
    { value: 'confirmed', label: `Confirmed (${confirmedCount})` },
    { value: 'cancelled', label: `Cancelled (${cancelledCount})` },
  ] as const;

  const filteredEmptyTitle =
    filter === 'confirmed' ? 'No confirmed bookings.' : 'No cancelled bookings.';

  return (
    <section aria-labelledby="my-bookings-heading" className="flex w-full max-w-4xl flex-col gap-6">
      <h1 id="my-bookings-heading" className="font-display text-section font-semibold text-ink">
        My bookings
      </h1>

      {bannerError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-ticket border border-cancelled-border bg-cancelled-bg px-4 py-3 text-sm font-semibold text-cancelled"
        >
          <span>{bannerError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setBannerError(null)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-cancelled hover:bg-stock/60"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <BookingsSkeletonList />
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-4 rounded-ticket border border-cancelled-border bg-cancelled-bg p-5"
        >
          <p className="text-base font-semibold text-cancelled">{error}</p>
          <Button variant="secondary" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          title="You have no bookings yet."
          action={
            <Link
              to="/events"
              className="hum-btn hum-btn-primary inline-flex min-h-[44px] items-center px-5 py-2.5 text-base font-semibold"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <>
          <div role="group" aria-label="Filter bookings by status" className="flex flex-wrap gap-2">
            {filterChips.map((chip) => {
              const isActive = filter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setFilter(chip.value)}
                  className={[
                    'inline-flex min-h-[44px] items-center rounded-control border px-3.5 py-2 text-sm font-semibold tabular-nums',
                    'transition-[background-color,border-color,color] duration-micro ease-out',
                    isActive
                      ? 'border-accent bg-accent text-accent-ink'
                      : 'border-field-edge bg-stock text-ink hover:bg-stub',
                  ].join(' ')}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {filteredBookings.length === 0 ? (
            <EmptyState
              title={filteredEmptyTitle}
              action={
                <Button variant="secondary" onClick={() => setFilter('all')}>
                  Show all bookings
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-4">
              {filteredBookings.map((booking) => (
                <BookingTicket
                  key={booking.id}
                  booking={booking}
                  onCancelRequest={handleOpenCancel}
                  onPreviewRequest={handleOpenPreview}
                  now={now}
                />
              ))}
            </div>
          )}
        </>
      )}

      <TicketPreviewModal
        booking={previewTarget}
        holderName={auth?.user?.name}
        onClose={handleClosePreview}
        onCancelRequest={handleOpenCancel}
        now={now}
      />

      <CancelBookingModal
        booking={cancelTarget}
        isCancelling={cancellingId !== null}
        error={modalError}
        onClose={handleCloseCancel}
        onConfirm={handleConfirmCancel}
      />
    </section>
  );
}

export default MyBookingsPage;
