import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookTicketsModal } from '../components/events/BookTicketsModal';
import { EventProgramme } from '../components/events/EventProgramme';
import { SearchFilters } from '../components/events/SearchFilters';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useEvents } from '../hooks/useEvents';
import type { Event, EventSearchParams } from '../types/api';
import { filtersToSearchParams, parseSearchParamsToFilters } from '../utils/eventFilters';

export interface DashboardPageProps {
  now?: Date;
}

function EventsSkeletonGrid() {
  return (
    <div aria-busy="true" aria-label="Loading events" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {[0, 1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="flex flex-col gap-3 rounded-ticket border border-rule bg-stock p-5 sm:flex-row"
        >
          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="space-y-3 sm:w-48">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage({ now }: DashboardPageProps) {
  useDocumentTitle('Events');
  const { isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [bookingEventId, setBookingEventId] = useState<string | null>(null);
  const [bookingEventSnapshot, setBookingEventSnapshot] = useState<Event | null>(null);

  const filters = useMemo(() => parseSearchParamsToFilters(searchParams), [searchParams]);
  const { events, isLoading, error, hasFilters, retry, refresh, decrementEventSeats } =
    useEvents(filters);

  const activeBookingEvent = useMemo(() => {
    if (!bookingEventId) {
      return null;
    }
    return events.find((item) => item.id === bookingEventId) ?? bookingEventSnapshot;
  }, [bookingEventId, events, bookingEventSnapshot]);

  const handleFiltersChange = useCallback(
    (nextFilters: EventSearchParams) => {
      setSearchParams(filtersToSearchParams(nextFilters), { replace: true });
    },
    [setSearchParams],
  );

  const handleClearFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const handleOpenBooking = useCallback((event: Event) => {
    setBookingEventId(event.id);
    setBookingEventSnapshot(event);
  }, []);

  const handleCloseBooking = useCallback(() => {
    setBookingEventId(null);
    setBookingEventSnapshot(null);
  }, []);

  const resultCountText = events.length === 1 ? '1 event' : `${events.length} events`;

  return (
    <section aria-labelledby="dashboard-heading" className="flex flex-col gap-6">
      <h1 id="dashboard-heading" className="font-display text-2xl font-bold text-ink">
        Upcoming events
      </h1>

      <SearchFilters filters={filters} onChange={handleFiltersChange} />

      {isLoading ? (
        <EventsSkeletonGrid />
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
      ) : events.length === 0 ? (
        hasFilters ? (
          <EmptyState
            title="No events match these filters."
            action={
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No upcoming events are listed right now."
            action={
              isAdmin ? (
                <Link
                  to="/admin/events"
                  className="inline-flex min-h-[44px] items-center rounded-control border border-field-edge bg-stock px-4 py-2 text-base font-semibold text-ink hover:bg-stub"
                >
                  Create event
                </Link>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          <p className="tabular-nums text-sm font-semibold text-muted" aria-live="polite">
            {resultCountText}
          </p>
          <EventProgramme events={events} onBook={handleOpenBooking} now={now} />
        </>
      )}

      <BookTicketsModal
        event={activeBookingEvent}
        onClose={handleCloseBooking}
        onBooked={decrementEventSeats}
        onRefresh={refresh}
      />
    </section>
  );
}

export default DashboardPage;
