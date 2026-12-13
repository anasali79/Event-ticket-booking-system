import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listEventsApi, searchEventsApi } from '../api/events';
import type { Event, EventSearchParams } from '../types/api';
import {
  hasActiveEventFilters,
  sanitizeEventFilters,
  validateEventFilters,
} from '../utils/eventFilters';

export interface UseEventsResult {
  events: Event[];
  isLoading: boolean;
  error: string | null;
  hasFilters: boolean;
  retry: () => void;
  refresh: () => void;
  decrementEventSeats: (eventId: string, tickets: number) => void;
}

interface EventsFetchState {
  events: Event[];
  settledKey: string | null;
  error: string | null;
}

export function useEvents(filters: EventSearchParams): UseEventsResult {
  const cleanedFilters = useMemo(() => sanitizeEventFilters(filters), [filters]);
  const hasFilters = hasActiveEventFilters(cleanedFilters);
  const validationError = validateEventFilters(cleanedFilters);

  const [fetchNonce, setFetchNonce] = useState(0);
  const [state, setState] = useState<EventsFetchState>({
    events: [],
    settledKey: null,
    error: null,
  });
  const requestIdRef = useRef(0);

  const filterKey = JSON.stringify(cleanedFilters);
  const requestKey = validationError ? null : `${filterKey}::${fetchNonce}`;

  useEffect(() => {
    if (requestKey === null) {
      return;
    }

    const requestId = ++requestIdRef.current;
    const request = hasFilters ? searchEventsApi(cleanedFilters) : listEventsApi();

    request
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState({
          events: data,
          settledKey: requestKey,
          error: null,
        });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState((prev) => ({
          events: prev.events,
          settledKey: requestKey,
          error: 'Unable to load events. Check your connection and retry.',
        }));
      });

    return () => {
      requestIdRef.current += 1;
    };
    // requestKey encodes stabilized filterKey and fetchNonce cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, hasFilters]);

  const refresh = useCallback(() => {
    setFetchNonce((prev) => prev + 1);
  }, []);

  const decrementEventSeats = useCallback((eventId: string, tickets: number) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((event) =>
        event.id === eventId
          ? { ...event, seatsAvailable: Math.max(0, event.seatsAvailable - tickets) }
          : event,
      ),
    }));
  }, []);

  const isLoading = requestKey !== null && state.settledKey !== requestKey;
  const error =
    requestKey !== null && state.settledKey === requestKey ? state.error : null;

  return {
    events: state.events,
    isLoading,
    error,
    hasFilters,
    retry: refresh,
    refresh,
    decrementEventSeats,
  };
}
