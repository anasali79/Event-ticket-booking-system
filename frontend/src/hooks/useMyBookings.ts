import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelBookingApi, listMyBookingsApi } from '../api/bookings';
import { getErrorCode, getErrorMessage } from '../api/errors';
import type { BookingWithEvent } from '../types/api';

export type CancelBookingResult =
  | { ok: true }
  | { ok: false; message: string; staleConflict: boolean };

export interface UseMyBookingsResult {
  bookings: BookingWithEvent[];
  isLoading: boolean;
  error: string | null;
  cancellingId: string | null;
  retry: () => void;
  refresh: () => void;
  cancelBooking: (bookingId: string) => Promise<CancelBookingResult>;
}

interface MyBookingsFetchState {
  bookings: BookingWithEvent[];
  settledKey: number | null;
  error: string | null;
}

function sortBookingsNewestFirst(list: BookingWithEvent[]): BookingWithEvent[] {
  return [...list].sort((a, b) => {
    const diff = Date.parse(b.bookedAt) - Date.parse(a.bookedAt);
    if (!Number.isNaN(diff) && diff !== 0) {
      return diff;
    }
    return 0;
  });
}

/**
 * Loads the authenticated user's bookings newest-first and handles in-place
 * cancellation updates and conflict refreshes.
 */
export function useMyBookings(): UseMyBookingsResult {
  const [fetchNonce, setFetchNonce] = useState(0);
  const [state, setState] = useState<MyBookingsFetchState>({
    bookings: [],
    settledKey: null,
    error: null,
  });
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const inFlightCancelRef = useRef(false);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    listMyBookingsApi()
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState({
          bookings: sortBookingsNewestFirst(data),
          settledKey: fetchNonce,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState((prev) => ({
          bookings: prev.bookings,
          settledKey: fetchNonce,
          error: getErrorMessage(err),
        }));
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchNonce]);

  const retry = useCallback(() => {
    setFetchNonce((prev) => prev + 1);
  }, []);

  const refresh = useCallback(() => {
    const requestId = ++requestIdRef.current;

    listMyBookingsApi()
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState((prev) => ({
          ...prev,
          bookings: sortBookingsNewestFirst(data),
          error: null,
        }));
      })
      .catch(() => {
        // Keep existing bookings intact if background conflict sync fails.
      });
  }, []);

  const cancelBooking = useCallback(
    async (bookingId: string): Promise<CancelBookingResult> => {
      if (inFlightCancelRef.current) {
        return { ok: false, message: '', staleConflict: false };
      }

      inFlightCancelRef.current = true;
      setCancellingId(bookingId);

      try {
        const updated = await cancelBookingApi(bookingId);
        setState((prev) => ({
          ...prev,
          bookings: prev.bookings.map((item) =>
            item.id === bookingId
              ? {
                  ...item,
                  status: updated.status,
                  cancelledAt: updated.cancelledAt ?? item.cancelledAt,
                  canCancel: false,
                }
              : item,
          ),
        }));
        return { ok: true };
      } catch (err) {
        const code = getErrorCode(err);
        const message = getErrorMessage(err);
        const staleConflict =
          code === 'BOOKING_ALREADY_CANCELLED' || code === 'EVENT_ALREADY_STARTED';

        if (staleConflict) {
          refresh();
        }

        return { ok: false, message, staleConflict };
      } finally {
        inFlightCancelRef.current = false;
        setCancellingId(null);
      }
    },
    [refresh],
  );

  const isLoading = state.settledKey !== fetchNonce;
  const error = state.settledKey === fetchNonce ? state.error : null;

  return {
    bookings: state.bookings,
    isLoading,
    error,
    cancellingId,
    retry,
    refresh,
    cancelBooking,
  };
}
