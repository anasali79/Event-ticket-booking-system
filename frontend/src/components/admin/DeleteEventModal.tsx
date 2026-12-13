import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../../api/errors';
import { deleteEventApi } from '../../api/events';
import { useToast } from '../../hooks/useToast';
import type { Event } from '../../types/api';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DeleteEventModalProps {
  event: Event | null;
  onClose: () => void;
  onDeleted: (eventId: string) => void;
}

interface DeleteEventContentProps {
  event: Event;
  onClose: () => void;
  onDeleted: (eventId: string) => void;
}

function DeleteEventContent({ event, onClose, onDeleted }: DeleteEventContentProps) {
  const { showToast } = useToast();
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  const handleConfirmDelete = async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setApiError(null);

    try {
      await deleteEventApi(event.id);
      onDeleted(event.id);
      showToast('Event deleted', 'success');
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-base text-ink">
        Delete <span className="font-semibold">{event.name}</span> (
        <span className="tabular-nums font-semibold tracking-[0.01em]">{event.eventCode}</span>)?
        This removes the event from upcoming listings.
      </p>

      {apiError ? (
        <p
          role="alert"
          className="rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
        >
          {apiError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 border-t border-rule pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="danger"
          loading={submitting}
          onClick={() => void handleConfirmDelete()}
        >
          Delete event
        </Button>
      </div>
    </div>
  );
}

/**
 * Confirmation modal for deleting an event without bookings, surfacing 409 conflict guidance inline.
 */
export function DeleteEventModal({ event, onClose, onDeleted }: DeleteEventModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleModalClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  return (
    <Modal isOpen={Boolean(event)} onClose={handleModalClose} title="Delete event">
      {event ? (
        <DeleteEventContent
          key={event.id}
          event={event}
          onClose={handleModalClose}
          onDeleted={onDeleted}
        />
      ) : null}
    </Modal>
  );
}
