import { Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { DeleteEventModal } from '../components/admin/DeleteEventModal';
import { EventFormModal } from '../components/admin/EventFormModal';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAdminEvents } from '../hooks/useAdminEvents';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Event } from '../types/api';
import { formatINR } from '../utils/currency';
import { formatDateTime } from '../utils/datetime';
import { CATEGORY_LABELS } from '../utils/eventFilters';

export interface AdminEventsPageProps {
  now?: Date;
}

function AdminInventorySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading events inventory"
      className="hum-surface rounded-card border border-rule p-4"
    >
      <div className="space-y-4">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="grid grid-cols-1 gap-3 border-b border-rule pb-4 last:border-b-0 last:pb-0 lg:grid-cols-6 lg:items-center"
          >
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-9 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}

function formatTimeWithZone(isoUtc: string): { dateLabel: string; timeWithZone: string } {
  const formatted = formatDateTime(isoUtc);
  const timeWithZone = formatted.timezoneName
    ? `${formatted.timeLabel} ${formatted.timezoneName}`
    : formatted.timeLabel;
  return {
    dateLabel: formatted.dateLabel,
    timeWithZone,
  };
}

interface EventRowActionsProps {
  event: Event;
  onEdit: (event: Event) => void;
  onAddSeats: (event: Event) => void;
  onDelete: (event: Event) => void;
}

function EventRowActions({ event, onEdit, onAddSeats, onDelete }: EventRowActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        className="px-3 py-1.5 text-sm"
        onClick={() => onEdit(event)}
      >
        Edit
      </Button>
      <Button
        type="button"
        variant="secondary"
        className="px-3 py-1.5 text-sm"
        onClick={() => onAddSeats(event)}
      >
        Add seats
      </Button>
      <button
        type="button"
        onClick={() => onDelete(event)}
        className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-cancelled-border bg-stock px-3 py-1.5 text-sm font-semibold text-cancelled transition-[background-color,border-color,color,transform] duration-micro ease-out hover:bg-cancelled-bg"
      >
        Delete event
      </button>
    </div>
  );
}

export function AdminEventsPage({ now }: AdminEventsPageProps) {
  useDocumentTitle('Manage events');
  const { events, isLoading, error, retry, upsertEvent, removeEvent } = useAdminEvents();

  const [formOpen, setFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingSnapshot, setEditingSnapshot] = useState<Event | null>(null);

  const [seatsEventId, setSeatsEventId] = useState<string | null>(null);
  const [seatsSnapshot, setSeatsSnapshot] = useState<Event | null>(null);

  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [deletingSnapshot, setDeletingSnapshot] = useState<Event | null>(null);

  const activeEditingEvent = useMemo(() => {
    if (!editingEventId) {
      return null;
    }
    return events.find((item) => item.id === editingEventId) ?? editingSnapshot;
  }, [editingEventId, events, editingSnapshot]);

  const activeSeatsEvent = useMemo(() => {
    if (!seatsEventId) {
      return null;
    }
    return events.find((item) => item.id === seatsEventId) ?? seatsSnapshot;
  }, [seatsEventId, events, seatsSnapshot]);

  const activeDeletingEvent = useMemo(() => {
    if (!deletingEventId) {
      return null;
    }
    return events.find((item) => item.id === deletingEventId) ?? deletingSnapshot;
  }, [deletingEventId, events, deletingSnapshot]);

  const handleOpenCreate = useCallback(() => {
    setEditingEventId(null);
    setEditingSnapshot(null);
    setFormOpen(true);
  }, []);

  const handleOpenEdit = useCallback((event: Event) => {
    setEditingEventId(event.id);
    setEditingSnapshot(event);
    setFormOpen(true);
  }, []);

  const handleCloseForm = useCallback(() => {
    setFormOpen(false);
    setEditingEventId(null);
    setEditingSnapshot(null);
  }, []);

  const handleOpenAddSeats = useCallback((event: Event) => {
    setSeatsEventId(event.id);
    setSeatsSnapshot(event);
  }, []);

  const handleCloseAddSeats = useCallback(() => {
    setSeatsEventId(null);
    setSeatsSnapshot(null);
  }, []);

  const handleOpenDelete = useCallback((event: Event) => {
    setDeletingEventId(event.id);
    setDeletingSnapshot(event);
  }, []);

  const handleCloseDelete = useCallback(() => {
    setDeletingEventId(null);
    setDeletingSnapshot(null);
  }, []);

  return (
    <section aria-labelledby="admin-events-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b border-rule pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 id="admin-events-heading" className="font-display text-section font-semibold text-ink">
            Events inventory
          </h1>
          <p className="mt-1 text-sm text-muted">Only upcoming events are listed.</p>
        </div>

        <Button type="button" variant="primary" onClick={handleOpenCreate} className="sm:shrink-0">
          <Plus className="inline h-4 w-4 align-text-bottom" aria-hidden="true" /> Create event
        </Button>
      </div>

      {isLoading ? (
        <AdminInventorySkeleton />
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
        <EmptyState
          title="No upcoming events exist yet."
          description="Create an event to open ticket sales."
          action={
            <Button type="button" variant="primary" onClick={handleOpenCreate}>
              Create event
            </Button>
          }
        />
      ) : (
        <>
          <div className="hum-surface hidden overflow-x-auto rounded-card border border-rule lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-rule">
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-muted">
                    Code
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-muted">
                    Event and venue
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-muted">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-muted">
                    Date and time
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-sm font-semibold text-muted">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-sm font-semibold text-muted">
                    Seats
                  </th>
                  <th scope="col" className="px-4 py-3 text-sm font-semibold text-muted">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => {
                  const { dateLabel, timeWithZone } = formatTimeWithZone(event.dateTime);
                  return (
                    <tr
                      key={event.id}
                      className="border-b border-rule transition-[background-color] duration-micro ease-out last:border-b-0 hover:bg-stub"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 align-top tabular-nums text-sm font-semibold tracking-[0.01em] text-ink">
                        {event.eventCode}
                      </td>
                      <td className="min-w-[220px] px-4 py-3.5 align-top">
                        <p className="font-semibold text-ink">{event.name}</p>
                        <p className="mt-0.5 text-sm text-muted">{event.venue}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-sm text-ink">
                        {CATEGORY_LABELS[event.category]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top tabular-nums text-sm">
                        <p className="text-ink">{dateLabel}</p>
                        <p className="mt-0.5 text-muted">{timeWithZone}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top tabular-nums text-sm font-semibold text-ink">
                        {formatINR(event.ticketPrice)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right align-top tabular-nums text-sm font-semibold text-ink">
                        {event.seatsAvailable}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <EventRowActions
                          event={event}
                          onEdit={handleOpenEdit}
                          onAddSeats={handleOpenAddSeats}
                          onDelete={handleOpenDelete}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div data-testid="admin-events-cards" className="space-y-3 lg:hidden">
            {events.map((event) => {
              const { dateLabel, timeWithZone } = formatTimeWithZone(event.dateTime);
              return (
                <article
                  key={event.id}
                  className="hum-surface space-y-3 rounded-ticket border border-rule p-4"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-muted">{CATEGORY_LABELS[event.category]}</span>
                    <span className="tabular-nums text-sm font-semibold tracking-[0.01em] text-ink">
                      {event.eventCode}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-xl font-semibold text-ink">{event.name}</h2>
                    <p className="mt-0.5 text-sm text-muted">{event.venue}</p>
                  </div>

                  <dl className="grid grid-cols-1 gap-2 border-t border-rule pt-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-muted">Date and time</dt>
                      <dd className="tabular-nums text-ink">
                        {dateLabel} at {timeWithZone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Price</dt>
                      <dd className="tabular-nums font-semibold text-ink">
                        {formatINR(event.ticketPrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Seats available</dt>
                      <dd className="tabular-nums font-semibold text-ink">
                        {event.seatsAvailable}
                      </dd>
                    </div>
                  </dl>

                  <div className="border-t border-rule pt-3">
                    <EventRowActions
                      event={event}
                      onEdit={handleOpenEdit}
                      onAddSeats={handleOpenAddSeats}
                      onDelete={handleOpenDelete}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <EventFormModal
        isOpen={formOpen}
        event={activeEditingEvent}
        onClose={handleCloseForm}
        onSuccess={upsertEvent}
        now={now}
      />

      <AddSeatsModal
        event={activeSeatsEvent}
        onClose={handleCloseAddSeats}
        onSuccess={upsertEvent}
      />

      <DeleteEventModal
        event={activeDeletingEvent}
        onClose={handleCloseDelete}
        onDeleted={removeEvent}
      />
    </section>
  );
}

export default AdminEventsPage;
