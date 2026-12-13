import { useCallback, useEffect, useRef, useState } from 'react';
import { listEventsApi } from '../api/events';
import type { Event } from '../types/api';

export interface UseAdminEventsResult {
  events: Event[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  refresh: () => void;
  upsertEvent: (event: Event) => void;
  removeEvent: (eventId: string) => void;
}

interface AdminEventsState {
  events: Event[];
  settledNonce: number | null;
  error: string | null;
}

function sortByDateAscending(events: Event[]): Event[] {
  return [...events].sort((a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime));
}

/**
 * Manages upcoming admin event inventory fetching, retry, and local row mutations.
 */
export function useAdminEvents(): UseAdminEventsResult {
  const [fetchNonce, setFetchNonce] = useState(0);
  const [state, setState] = useState<AdminEventsState>({
    events: [],
    settledNonce: null,
    error: null,
  });
  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    listEventsApi()
      .then((data) => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState({
          events: sortByDateAscending(data),
          settledNonce: fetchNonce,
          error: null,
        });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setState((prev) => ({
          events: prev.events,
          settledNonce: fetchNonce,
          error: 'Unable to load events. Check your connection and retry.',
        }));
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchNonce]);

  const refresh = useCallback(() => {
    setFetchNonce((prev) => prev + 1);
  }, []);

  const upsertEvent = useCallback((updatedEvent: Event) => {
    setState((prev) => {
      const exists = prev.events.some((item) => item.id === updatedEvent.id);
      const nextEvents = exists
        ? prev.events.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
        : [...prev.events, updatedEvent];
      return {
        ...prev,
        events: sortByDateAscending(nextEvents),
      };
    });
  }, []);

  const removeEvent = useCallback((eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((item) => item.id !== eventId),
    }));
  }, []);

  const isLoading = state.settledNonce !== fetchNonce;
  const error = state.settledNonce === fetchNonce ? state.error : null;

  return {
    events: state.events,
    isLoading,
    error,
    retry: refresh,
    refresh,
    upsertEvent,
    removeEvent,
  };
}
