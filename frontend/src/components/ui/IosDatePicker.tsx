import { format, isValid, parseISO } from 'date-fns';
import { Calendar, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';

export interface IosDatePickerProps {
  label: string;
  name: string;
  value: string;
  onChange: (nextIsoDate: string) => void;
  minDate?: Date;
  maxDate?: Date;
  placeholder?: string;
}

function parseIsoDay(raw: string): Date | undefined {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return undefined;
  }
  const parsed = parseISO(trimmed);
  return isValid(parsed) ? parsed : undefined;
}

function addDaysToToday(offset: number): string {
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  base.setDate(base.getDate() + offset);
  return format(base, 'yyyy-MM-dd');
}

function formatReadableChip(raw: string): string | null {
  const date = parseIsoDay(raw);
  if (!date) {
    return null;
  }
  return format(date, 'dd MMM');
}

/**
 * Accessible iOS-styled compact date selector combining keyboard YYYY-MM-DD entry
 * with a spring-animated react-day-picker calendar sheet popover.
 */
export function IosDatePicker({
  label,
  name,
  value,
  onChange,
  placeholder = 'YYYY-MM-DD',
}: IosDatePickerProps) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseIsoDay(value);
  const friendlyChip = formatReadableChip(value);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleCalendarSelect = (day: Date | undefined) => {
    if (!day) {
      onChange('');
      setOpen(false);
      return;
    }
    onChange(format(day, 'yyyy-MM-dd'));
    setOpen(false);
  };

  const calendarTriggerLabel = name === 'startDate' ? 'From calendar' : name === 'endDate' ? 'To calendar' : 'Open calendar';

  return (
    <div ref={containerRef} className="relative flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {friendlyChip ? (
          <span className="tabular-nums text-xs font-medium text-accent-2">{friendlyChip}</span>
        ) : null}
      </div>

      <div className="relative flex min-w-0 items-center">
        <input
          id={inputId}
          name={name}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-[44px] w-full min-w-0 rounded-control border border-field-edge bg-stock py-2 pl-3.5 pr-12 tabular-nums text-base font-medium text-ink shadow-inset-input placeholder:text-muted transition-[border-color] duration-micro ease-out"
        />
        <button
          type="button"
          aria-label={calendarTriggerLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((prev) => !prev)}
          className="absolute right-0.5 inline-flex h-11 w-11 items-center justify-center rounded-control text-ink transition-colors duration-micro ease-out hover:bg-stub focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:scale-95"
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label={`${label} calendar`}
          className="ios-calendar-popover animate-dialog-enter absolute left-0 top-full z-[250] mt-2 w-[316px] max-w-[calc(100vw-2rem)] rounded-card p-3.5 text-ink"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-rule pb-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange(addDaysToToday(0));
                  setOpen(false);
                }}
                className="inline-flex min-h-[44px] items-center rounded-full bg-paper-2 px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-micro ease-out hover:bg-accent hover:text-accent-ink"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(addDaysToToday(1));
                  setOpen(false);
                }}
                className="inline-flex min-h-[44px] items-center rounded-full bg-paper-2 px-3 py-1.5 text-xs font-semibold text-ink transition-colors duration-micro ease-out hover:bg-accent hover:text-accent-ink"
              >
                Tomorrow
              </button>
              {value ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-full bg-cancelled-bg px-3 py-1.5 text-xs font-semibold text-cancelled transition-opacity duration-micro ease-out hover:opacity-85"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={`Close ${label.toLowerCase()} calendar`}
              onClick={() => setOpen(false)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-stub hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <DayPicker
            mode="single"
            animate
            showOutsideDays
            selected={selectedDate}
            defaultMonth={selectedDate ?? new Date()}
            onSelect={handleCalendarSelect}
          />
        </div>
      ) : null}
    </div>
  );
}
