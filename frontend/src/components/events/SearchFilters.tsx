import { addDays, format, nextSaturday, nextSunday } from 'date-fns';
import { X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { EVENT_CATEGORIES, type EventCategory, type EventSearchParams } from '../../types/api';
import {
  CATEGORY_LABELS,
  filtersEqual,
  sanitizeEventFilters,
  validateEventFilters,
} from '../../utils/eventFilters';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { IosDatePicker } from '../ui/IosDatePicker';

export interface SearchFiltersProps {
  filters: EventSearchParams;
  onChange: (nextFilters: EventSearchParams) => void;
}

interface FilterDraft {
  name: string;
  venue: string;
  category: EventCategory | '';
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}

function toDraft(filters: EventSearchParams): FilterDraft {
  return {
    name: filters.name ?? '',
    venue: filters.venue ?? '',
    category: filters.category ?? '',
    startDate: filters.startDate ?? '',
    endDate: filters.endDate ?? '',
    minPrice: filters.minPrice !== undefined ? String(filters.minPrice) : '',
    maxPrice: filters.maxPrice !== undefined ? String(filters.maxPrice) : '',
  };
}

function toParams(draft: FilterDraft): EventSearchParams {
  return sanitizeEventFilters({
    name: draft.name,
    venue: draft.venue,
    category: draft.category,
    startDate: draft.startDate,
    endDate: draft.endDate,
    minPrice: draft.minPrice,
    maxPrice: draft.maxPrice,
  });
}

interface FilterChipItem {
  key: keyof FilterDraft;
  label: string;
  removeLabel: string;
}

interface FilterChipDescriptor {
  key: keyof FilterDraft;
  formatLabel: (value: string) => string;
  formatRemoveLabel: (value: string) => string;
}

const CHIP_DESCRIPTORS: readonly FilterChipDescriptor[] = [
  {
    key: 'name',
    formatLabel: (value) => `Name: ${value}`,
    formatRemoveLabel: (value) => `Remove filter: ${value}`,
  },
  {
    key: 'venue',
    formatLabel: (value) => `Venue: ${value}`,
    formatRemoveLabel: (value) => `Remove filter: ${value}`,
  },
  {
    key: 'category',
    formatLabel: (value) => `Category: ${CATEGORY_LABELS[value as EventCategory]}`,
    formatRemoveLabel: (value) => `Remove filter: ${CATEGORY_LABELS[value as EventCategory]}`,
  },
  {
    key: 'startDate',
    formatLabel: (value) => `From: ${value}`,
    formatRemoveLabel: (value) => `Remove filter: from ${value}`,
  },
  {
    key: 'endDate',
    formatLabel: (value) => `To: ${value}`,
    formatRemoveLabel: (value) => `Remove filter: to ${value}`,
  },
  {
    key: 'minPrice',
    formatLabel: (value) => `Min price: ₹${value}`,
    formatRemoveLabel: (value) => `Remove filter: minimum ₹${value}`,
  },
  {
    key: 'maxPrice',
    formatLabel: (value) => `Max price: ₹${value}`,
    formatRemoveLabel: (value) => `Remove filter: maximum ₹${value}`,
  },
];

function buildActiveChips(filters: EventSearchParams): FilterChipItem[] {
  const cleaned = sanitizeEventFilters(filters);
  const chips: FilterChipItem[] = [];

  for (const descriptor of CHIP_DESCRIPTORS) {
    const rawValue = cleaned[descriptor.key];
    if (rawValue !== undefined && rawValue !== '') {
      const value = String(rawValue);
      chips.push({
        key: descriptor.key,
        label: descriptor.formatLabel(value),
        removeLabel: descriptor.formatRemoveLabel(value),
      });
    }
  }

  return chips;
}

interface DayPreset {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
}

function buildDayPresets(baseDate: Date): readonly DayPreset[] {
  const today = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 12);
  const todayIso = format(today, 'yyyy-MM-dd');
  const tomorrowIso = format(addDays(today, 1), 'yyyy-MM-dd');
  const next7Iso = format(addDays(today, 7), 'yyyy-MM-dd');

  const dayOfWeek = today.getDay();
  let weekendStart: Date;
  let weekendEnd: Date;
  if (dayOfWeek === 6) {
    weekendStart = today;
    weekendEnd = addDays(today, 1);
  } else if (dayOfWeek === 0) {
    weekendStart = today;
    weekendEnd = today;
  } else {
    weekendStart = nextSaturday(today);
    weekendEnd = nextSunday(today);
  }

  return [
    { id: 'all', label: 'All days', startDate: '', endDate: '' },
    { id: 'today', label: 'Today', startDate: todayIso, endDate: todayIso },
    { id: 'tomorrow', label: 'Tomorrow', startDate: tomorrowIso, endDate: tomorrowIso },
    {
      id: 'weekend',
      label: 'This weekend',
      startDate: format(weekendStart, 'yyyy-MM-dd'),
      endDate: format(weekendEnd, 'yyyy-MM-dd'),
    },
    { id: 'next7', label: 'Next 7 days', startDate: todayIso, endDate: next7Iso },
  ];
}

export function SearchFilters({ filters, onChange }: SearchFiltersProps) {
  const categoryId = useId();
  const [draft, setDraft] = useState<FilterDraft>(() => toDraft(filters));
  const draftRef = useRef<FilterDraft>(draft);
  const lastExternalRef = useRef<EventSearchParams>(sanitizeEventFilters(filters));
  const debounceTimerRef = useRef<number | null>(null);

  const dayPresets = useMemo(() => buildDayPresets(new Date()), []);

  const clearDebounce = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  useEffect(() => {
    const incoming = sanitizeEventFilters(filters);
    if (!filtersEqual(incoming, lastExternalRef.current)) {
      clearDebounce();
      lastExternalRef.current = incoming;
      const nextDraft = toDraft(incoming);
      draftRef.current = nextDraft;
      setDraft(nextDraft);
    }
  }, [filters]);

  useEffect(() => () => clearDebounce(), []);

  const validationError = validateEventFilters(toParams(draft));

  const commitDraft = (nextDraft: FilterDraft) => {
    const nextParams = toParams(nextDraft);
    if (validateEventFilters(nextParams)) {
      return;
    }
    lastExternalRef.current = nextParams;
    onChange(nextParams);
  };

  const handleDebouncedFieldChange = (
    field: 'name' | 'venue' | 'minPrice' | 'maxPrice',
    value: string,
  ) => {
    const nextDraft: FilterDraft = { ...draftRef.current, [field]: value };
    draftRef.current = nextDraft;
    setDraft(nextDraft);

    clearDebounce();
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      commitDraft(draftRef.current);
    }, 300);
  };

  const handleImmediateFieldChange = <K extends 'category' | 'startDate' | 'endDate'>(
    field: K,
    value: FilterDraft[K],
  ) => {
    const nextDraft: FilterDraft = { ...draftRef.current, [field]: value };
    draftRef.current = nextDraft;
    setDraft(nextDraft);

    clearDebounce();
    commitDraft(nextDraft);
  };

  const handleDayPresetSelect = (preset: DayPreset) => {
    const nextDraft: FilterDraft = {
      ...draftRef.current,
      startDate: preset.startDate,
      endDate: preset.endDate,
    };
    draftRef.current = nextDraft;
    setDraft(nextDraft);

    clearDebounce();
    commitDraft(nextDraft);
  };

  const handleRemoveChip = (key: keyof FilterDraft) => {
    const nextDraft: FilterDraft = { ...draftRef.current, [key]: '' };
    draftRef.current = nextDraft;
    setDraft(nextDraft);

    clearDebounce();
    const nextParams = toParams(nextDraft);
    lastExternalRef.current = nextParams;
    onChange(nextParams);
  };

  const handleClearFilters = () => {
    clearDebounce();
    const emptyDraft = toDraft({});
    draftRef.current = emptyDraft;
    setDraft(emptyDraft);
    lastExternalRef.current = {};
    onChange({});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearDebounce();
    commitDraft(draftRef.current);
  };

  const activeChips = buildActiveChips(filters);
  const hasAnyDraftInput = Object.values(draft).some((value) => value !== '');

  return (
    <form
      noValidate
      aria-label="Filter events"
      onSubmit={handleSubmit}
      className="hum-surface rounded-card border border-rule p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 border-b border-rule pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Stage filters"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={draft.category === ''}
              onClick={() => handleImmediateFieldChange('category', '')}
              className={[
                'inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-sm font-semibold',
                'motion-safe:transition-colors duration-micro ease-out motion-reduce:transition-none',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                draft.category === ''
                  ? 'bg-accent text-accent-ink shadow-[inset_0_0_0_1px_oklab(0.2_-0.0036_-0.0135/0.16)]'
                  : 'bg-paper-2 text-ink hover:bg-stub',
              ].join(' ')}
            >
              All stages
            </button>
            {EVENT_CATEGORIES.map((category) => {
              const isSelected = draft.category === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleImmediateFieldChange('category', category)}
                  className={[
                    'inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-sm font-semibold',
                    'motion-safe:transition-colors duration-micro ease-out motion-reduce:transition-none',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    isSelected
                      ? 'bg-accent text-accent-ink shadow-[inset_0_0_0_1px_oklab(0.2_-0.0036_-0.0135/0.16)]'
                      : 'bg-paper-2 text-ink hover:bg-stub',
                  ].join(' ')}
                >
                  {CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Day filter presets"
            className="flex flex-wrap items-center gap-1.5"
          >
            {dayPresets.map((preset) => {
              const isSelected =
                draft.startDate === preset.startDate && draft.endDate === preset.endDate;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleDayPresetSelect(preset)}
                  className={[
                    'inline-flex min-h-[44px] items-center rounded-full px-3 py-2 text-xs font-semibold sm:text-sm',
                    'motion-safe:transition-colors duration-micro ease-out motion-reduce:transition-none',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    isSelected ? 'bg-ink text-paper' : 'bg-paper-2 text-ink hover:bg-stub',
                  ].join(' ')}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Event name"
            name="name"
            type="search"
            placeholder="Search event name"
            value={draft.name}
            onChange={(event) => handleDebouncedFieldChange('name', event.target.value)}
          />

          <Input
            label="Venue"
            name="venue"
            type="text"
            placeholder="Search venue or city"
            value={draft.venue}
            onChange={(event) => handleDebouncedFieldChange('venue', event.target.value)}
          />

          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={categoryId} className="text-sm font-semibold text-ink">
              Category
            </label>
            <select
              id={categoryId}
              name="category"
              value={draft.category}
              onChange={(event) =>
                handleImmediateFieldChange('category', event.target.value as EventCategory | '')
              }
              className="min-h-[44px] w-full min-w-0 rounded-control border border-field-edge bg-stock px-3.5 py-2 text-base font-medium text-ink shadow-inset-input transition-[border-color] duration-micro ease-out"
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-3">
            <Input
              label="Min price (₹)"
              name="minPrice"
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={draft.minPrice}
              onChange={(event) => handleDebouncedFieldChange('minPrice', event.target.value)}
            />
            <Input
              label="Max price (₹)"
              name="maxPrice"
              type="text"
              inputMode="decimal"
              placeholder="5000"
              value={draft.maxPrice}
              onChange={(event) => handleDebouncedFieldChange('maxPrice', event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-4 sm:max-w-lg sm:grid-cols-2">
            <IosDatePicker
              label="Start date"
              name="startDate"
              value={draft.startDate}
              onChange={(nextValue) => handleImmediateFieldChange('startDate', nextValue)}
            />
            <IosDatePicker
              label="End date"
              name="endDate"
              value={draft.endDate}
              onChange={(nextValue) => handleImmediateFieldChange('endDate', nextValue)}
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={!hasAnyDraftInput && activeChips.length === 0}
            onClick={handleClearFilters}
            className="sm:shrink-0"
          >
            Clear filters
          </Button>
        </div>
      </div>

      {validationError ? (
        <p
          role="alert"
          className="mt-4 rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
        >
          {validationError}
        </p>
      ) : null}

      {activeChips.length > 0 ? (
        <ul aria-label="Active filters" className="mt-4 flex flex-wrap gap-2">
          {activeChips.map((chip) => (
            <li
              key={chip.key}
              className="inline-flex min-h-[44px] max-w-full min-w-0 items-center gap-1 rounded-full border border-rule bg-stub pl-3.5 pr-1 text-sm font-medium text-ink"
            >
              <span className="min-w-0 break-words">{chip.label}</span>
              <button
                type="button"
                aria-label={chip.removeLabel}
                onClick={() => handleRemoveChip(chip.key)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-stock hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
