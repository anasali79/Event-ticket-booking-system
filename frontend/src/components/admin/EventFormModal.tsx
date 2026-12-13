import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { getErrorCode, getErrorMessage } from '../../api/errors';
import { createEventApi, updateEventApi, uploadEventImageApi } from '../../api/events';
import { useToast } from '../../hooks/useToast';
import {
  EVENT_CATEGORIES,
  type Event,
  type EventCategory,
  type UpdateEventPayload,
} from '../../types/api';
import { toLocalInputValue } from '../../utils/datetime';
import { CATEGORY_LABELS } from '../../utils/eventFilters';
import { getEventCoverImage } from '../../utils/eventImages';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import {
  validateEventForm,
  validateEventImageFile,
  type EventFormErrors,
  type EventFormValues,
} from './eventValidation';

export interface EventFormModalProps {
  isOpen: boolean;
  event: Event | null;
  onClose: () => void;
  onSuccess: (event: Event) => void;
  now?: Date;
}

interface EventFormContentProps {
  event: Event | null;
  onClose: () => void;
  onSuccess: (event: Event) => void;
  now?: Date;
}

function getInitialValues(event: Event | null): {
  values: EventFormValues;
  initialDateTimeLocal: string;
} {
  if (!event) {
    return {
      values: {
        eventCode: '',
        name: '',
        venue: '',
        category: EVENT_CATEGORIES[0] ?? 'concert',
        dateTime: '',
        ticketPrice: '',
        seatsAvailable: '',
      },
      initialDateTimeLocal: '',
    };
  }

  const initialDateTimeLocal = toLocalInputValue(event.dateTime);
  return {
    values: {
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: initialDateTimeLocal,
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    },
    initialDateTimeLocal,
  };
}

function buildUpdatePayload(
  event: Event,
  parsed: NonNullable<ReturnType<typeof validateEventForm>['parsed']>,
  imageUrl: string | null,
): UpdateEventPayload {
  const payload: UpdateEventPayload = {};
  if (parsed.eventCode !== event.eventCode) {
    payload.eventCode = parsed.eventCode;
  }
  if (parsed.name !== event.name) {
    payload.name = parsed.name;
  }
  if (parsed.venue !== event.venue) {
    payload.venue = parsed.venue;
  }
  if (parsed.category !== event.category) {
    payload.category = parsed.category;
  }
  if (parsed.dateTimeUtc !== null) {
    payload.dateTime = parsed.dateTimeUtc;
  }
  if (parsed.ticketPrice !== event.ticketPrice) {
    payload.ticketPrice = parsed.ticketPrice;
  }
  const initialImageUrl = event.imageUrl ?? null;
  if (imageUrl !== initialImageUrl) {
    payload.imageUrl = imageUrl;
  }
  return payload;
}

function EventFormContent({ event, onClose, onSuccess, now }: EventFormContentProps) {
  const isEdit = event !== null;
  const { showToast } = useToast();
  const categorySelectId = useId();
  const categoryErrorId = `${categorySelectId}-error`;
  const imageInputId = useId();
  const imageHintId = `${imageInputId}-hint`;
  const imageErrorId = `${imageInputId}-error`;

  const [{ values: initialValues, initialDateTimeLocal }] = useState(() =>
    getInitialValues(event),
  );
  const [values, setValues] = useState<EventFormValues>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<EventFormErrors>({});
  const [imageUrl, setImageUrl] = useState<string | null>(() => event?.imageUrl ?? null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlightRef = useRef(false);

  const updateField = <K extends keyof EventFormValues>(key: K, nextValue: EventFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: nextValue }));
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setServerError(null);
  };

  const handleImageFileChange = async (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0];
    changeEvent.target.value = '';
    if (!file) {
      return;
    }

    const validationError = validateEventImageFile(file);
    if (validationError) {
      setImageError(validationError);
      return;
    }

    setImageError(null);
    setUploadingImage(true);
    try {
      const uploaded = await uploadEventImageApi(file);
      setImageUrl(uploaded.imageUrl);
    } catch (error) {
      setImageError(getErrorMessage(error));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (inFlightRef.current || uploadingImage) {
      return;
    }

    setServerError(null);
    const validation = validateEventForm(values, {
      isEdit,
      initialDateTimeLocal,
      now,
    });

    if (!validation.parsed) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    const parsed = validation.parsed;

    if (event) {
      const payload = buildUpdatePayload(event, parsed, imageUrl);
      if (Object.keys(payload).length === 0) {
        onClose();
        return;
      }

      inFlightRef.current = true;
      setSubmitting(true);
      try {
        const updatedEvent = await updateEventApi(event.id, payload);
        onSuccess(updatedEvent);
        showToast('Event updated', 'success');
        onClose();
      } catch (error) {
        if (getErrorCode(error) === 'DUPLICATE_EVENT_CODE') {
          setFieldErrors({ eventCode: getErrorMessage(error) });
        } else {
          setServerError(getErrorMessage(error));
        }
      } finally {
        inFlightRef.current = false;
        setSubmitting(false);
      }
      return;
    }

    if (parsed.dateTimeUtc === null || parsed.seatsAvailable === null) {
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const createdEvent = await createEventApi({
        eventCode: parsed.eventCode,
        name: parsed.name,
        venue: parsed.venue,
        category: parsed.category,
        dateTime: parsed.dateTimeUtc,
        ticketPrice: parsed.ticketPrice,
        seatsAvailable: parsed.seatsAvailable,
        ...(imageUrl ? { imageUrl } : {}),
      });
      onSuccess(createdEvent);
      showToast('Event created', 'success');
      onClose();
    } catch (error) {
      if (getErrorCode(error) === 'DUPLICATE_EVENT_CODE') {
        setFieldErrors({ eventCode: getErrorMessage(error) });
      } else {
        setServerError(getErrorMessage(error));
      }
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
      {serverError ? (
        <p
          role="alert"
          className="rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
        >
          {serverError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Event code"
          name="eventCode"
          type="text"
          placeholder="MUM-201"
          data-autofocus={!isEdit ? 'true' : undefined}
          value={values.eventCode}
          error={fieldErrors.eventCode}
          disabled={submitting}
          onChange={(changeEvent) =>
            updateField('eventCode', changeEvent.target.value.toUpperCase())
          }
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={categorySelectId} className="text-sm font-semibold text-ink">
            Category
          </label>
          <select
            id={categorySelectId}
            name="category"
            value={values.category}
            disabled={submitting}
            aria-invalid={fieldErrors.category ? 'true' : undefined}
            aria-describedby={fieldErrors.category ? categoryErrorId : undefined}
            onChange={(changeEvent) =>
              updateField('category', changeEvent.target.value as EventCategory)
            }
            className={[
              'min-h-[44px] w-full rounded-control border bg-stock px-3.5 py-2 text-base font-medium text-ink shadow-inset-input transition-[border-color] duration-micro ease-out',
              fieldErrors.category ? 'border-cancelled' : 'border-field-edge',
            ].join(' ')}
          >
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
          {fieldErrors.category ? (
            <p id={categoryErrorId} role="alert" className="text-xs font-semibold text-cancelled">
              {fieldErrors.category}
            </p>
          ) : null}
        </div>
      </div>

      <Input
        label="Event name"
        name="name"
        type="text"
        placeholder="Prateek Kuhad Silhouettes Tour"
        data-autofocus={isEdit ? 'true' : undefined}
        value={values.name}
        error={fieldErrors.name}
        disabled={submitting}
        onChange={(changeEvent) => updateField('name', changeEvent.target.value)}
      />

      <Input
        label="Venue"
        name="venue"
        type="text"
        placeholder="NCPA Jamshed Bhabha, Mumbai"
        value={values.venue}
        error={fieldErrors.venue}
        disabled={submitting}
        onChange={(changeEvent) => updateField('venue', changeEvent.target.value)}
      />

      <Input
        label="Date and time"
        name="dateTime"
        type="datetime-local"
        value={values.dateTime}
        error={fieldErrors.dateTime}
        disabled={submitting}
        onChange={(changeEvent) => updateField('dateTime', changeEvent.target.value)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Ticket price (₹)"
          name="ticketPrice"
          type="text"
          inputMode="decimal"
          placeholder="1450"
          value={values.ticketPrice}
          error={fieldErrors.ticketPrice}
          disabled={submitting}
          onChange={(changeEvent) => updateField('ticketPrice', changeEvent.target.value)}
        />

        {isEdit ? (
          <Input
            label="Seats available"
            name="seatsAvailable"
            type="text"
            value={values.seatsAvailable}
            disabled
            readOnly
            hint="Use Add seats to change seat capacity"
            className="cursor-not-allowed bg-stub text-muted"
          />
        ) : (
          <Input
            label="Seats available"
            name="seatsAvailable"
            type="text"
            inputMode="numeric"
            placeholder="120"
            value={values.seatsAvailable}
            error={fieldErrors.seatsAvailable}
            disabled={submitting}
            onChange={(changeEvent) => updateField('seatsAvailable', changeEvent.target.value)}
          />
        )}
      </div>

      <div className="space-y-2 border-t border-rule pt-4">
        <label htmlFor={imageInputId} className="block text-sm font-semibold text-ink">
          Cover image (optional)
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="h-16 w-28 shrink-0 overflow-hidden rounded-control border border-rule bg-paper-2">
            {imageUrl ? (
              <img
                src={getEventCoverImage(values.category, imageUrl)}
                alt="Event cover preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={getEventCoverImage(values.category)}
                alt="Default category cover preview"
                className="h-full w-full object-cover opacity-80"
              />
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <input
              id={imageInputId}
              name="coverImage"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={submitting || uploadingImage}
              aria-invalid={imageError ? 'true' : undefined}
              aria-describedby={imageError ? imageErrorId : imageHintId}
              onChange={(changeEvent) => void handleImageFileChange(changeEvent)}
              className="block w-full text-xs text-ink file:mr-3 file:min-h-[38px] file:cursor-pointer file:rounded-control file:border file:border-field-edge file:bg-stock file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink hover:file:bg-stub disabled:cursor-not-allowed disabled:opacity-55"
            />
            <p id={imageHintId} className="text-xs text-muted">
              {uploadingImage
                ? 'Uploading cover image...'
                : 'PNG, JPEG, or WebP up to 2 MB. Category cover used if omitted.'}
            </p>
            {imageUrl ? (
              <div>
                <button
                  type="button"
                  disabled={submitting || uploadingImage}
                  onClick={() => {
                    setImageUrl(null);
                    setImageError(null);
                  }}
                  className="inline-flex min-h-[36px] items-center whitespace-nowrap text-xs font-semibold text-cancelled hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  Remove image
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {imageError ? (
          <p id={imageErrorId} role="alert" className="text-xs font-semibold text-cancelled">
            {imageError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-rule pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={submitting}
          disabled={submitting || uploadingImage}
        >
          {isEdit ? 'Save changes' : 'Create event'}
        </Button>
      </div>
    </form>
  );
}

/**
 * Keyboard-accessible dialog supporting both creating an event and partial-updating an existing event.
 */
export function EventFormModal({ isOpen, event, onClose, onSuccess, now }: EventFormModalProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleModalClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  const formKey = event ? `${event.id}:${event.updatedAt}` : 'create';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={event ? 'Edit event' : 'Create event'}
    >
      {isOpen ? (
        <EventFormContent
          key={formKey}
          event={event}
          onClose={handleModalClose}
          onSuccess={onSuccess}
          now={now}
        />
      ) : null}
    </Modal>
  );
}
