import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../../api/errors';
import { addSeatsApi } from '../../api/events';
import { useToast } from '../../hooks/useToast';
import type { Event } from '../../types/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { validateAddSeats } from './eventValidation';

export interface AddSeatsModalProps {
  event: Event | null;
  onClose: () => void;
  onSuccess: (updatedEvent: Event) => void;
}

interface AddSeatsFormProps {
  event: Event;
  onClose: () => void;
  onSuccess: (updatedEvent: Event) => void;
}

function AddSeatsForm({ event, onClose, onSuccess }: AddSeatsFormProps) {
  const { showToast } = useToast();
  const [seatsInput, setSeatsInput] = useState('');
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  const validation = validateAddSeats(seatsInput);
  const shouldShowFieldError = hasSubmitted || seatsInput.trim() !== '';
  const fieldError = shouldShowFieldError ? validation.error ?? undefined : undefined;

  const handleSubmit = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (inFlightRef.current) {
      return;
    }

    setHasSubmitted(true);
    setApiError(null);

    if (!validation.valid || validation.seats === null) {
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const updatedEvent = await addSeatsApi(event.id, validation.seats);
      onSuccess(updatedEvent);
      showToast('Seats added', 'success');
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(submitEvent) => void handleSubmit(submitEvent)}
      className="space-y-4"
    >
      <div className="space-y-2 border-b border-rule pb-4">
        <h3 className="font-display text-xl font-semibold text-ink">{event.name}</h3>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-muted">Event code</dt>
            <dd className="tabular-nums font-semibold tracking-[0.01em] text-ink">
              {event.eventCode}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Current seats</dt>
            <dd className="tabular-nums font-semibold text-ink">{event.seatsAvailable}</dd>
          </div>
        </dl>
      </div>

      <Input
        label="Seats to add"
        name="seats"
        type="text"
        inputMode="numeric"
        placeholder="25"
        data-autofocus="true"
        value={seatsInput}
        error={fieldError}
        disabled={submitting}
        onChange={(changeEvent) => {
          setSeatsInput(changeEvent.target.value);
          setApiError(null);
        }}
      />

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
        <Button type="submit" variant="primary" loading={submitting}>
          Add seats
        </Button>
      </div>
    </form>
  );
}

/**
 * Dialog for atomically adding positive integer seat capacity to an upcoming event.
 */
export function AddSeatsModal({ event, onClose, onSuccess }: AddSeatsModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleModalClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  return (
    <Modal isOpen={Boolean(event)} onClose={handleModalClose} title="Add seats">
      {event ? (
        <AddSeatsForm
          key={event.id}
          event={event}
          onClose={handleModalClose}
          onSuccess={onSuccess}
        />
      ) : null}
    </Modal>
  );
}
