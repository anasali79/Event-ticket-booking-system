import { Drama, Mic, Minus, Music, Plus, Ticket, Trophy } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { EventCategory } from '../types/api';
import { calculateTotalINR, formatINR } from '../utils/currency';
import { CATEGORY_LABELS } from '../utils/eventFilters';

interface StageSample {
  category: Exclude<EventCategory, 'other'>;
  eventCode: string;
  name: string;
  venue: string;
  dateLabel: string;
  timeLabel: string;
  price: number;
  seatsLeft: number;
  tileClasses: string;
  dotClass: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const STAGE_SAMPLES: readonly StageSample[] = [
  {
    category: 'concert',
    eventCode: 'NH7-PUNE26',
    name: 'NH7 Weekender Stage',
    venue: 'Mahalaxmi Lawns, Pune',
    dateLabel: 'Sat, 20 Dec',
    timeLabel: '6:30 PM IST',
    price: 2499,
    seatsLeft: 18,
    tileClasses: 'bg-accent text-accent-ink border-accent-deep/50',
    dotClass: 'bg-accent',
    icon: Music,
  },
  {
    category: 'conference',
    eventCode: 'REACT-IN26',
    name: 'React India Summit',
    venue: 'Nehru Centre, Mumbai',
    dateLabel: 'Mon, 22 Dec',
    timeLabel: '9:30 AM IST',
    price: 3999,
    seatsLeft: 6,
    tileClasses: 'bg-accent-3 text-accent-ink border-accent-3-deep/50',
    dotClass: 'bg-accent-3',
    icon: Mic,
  },
  {
    category: 'sports',
    eventCode: 'BLR-DERBY',
    name: 'Bengaluru Derby Match',
    venue: 'Kanteerava Stadium, Bengaluru',
    dateLabel: 'Wed, 24 Dec',
    timeLabel: '7:30 PM IST',
    price: 850,
    seatsLeft: 24,
    tileClasses: 'bg-mint text-accent-ink border-mint-deep/50',
    dotClass: 'bg-mint',
    icon: Trophy,
  },
  {
    category: 'theatre',
    eventCode: 'PRITHVI-04',
    name: 'Prithvi Evening Play',
    venue: 'Prithvi Theatre, Mumbai',
    dateLabel: 'Fri, 26 Dec',
    timeLabel: '8:00 PM IST',
    price: 600,
    seatsLeft: 4,
    tileClasses: 'bg-accent-2 text-paper border-accent-2/60',
    dotClass: 'bg-accent-2',
    icon: Drama,
  },
];

interface BookingMoment {
  id: string;
  tabLabel: string;
  title: string;
  description: string;
  previewBadge: string;
  previewLinePrefix: string;
  previewHighlight: string;
  previewLineSuffix: string;
  previewFooter: string;
  tone: 'neutral' | 'lowStock' | 'confirmed' | 'cancelled';
}

const BOOKING_MOMENTS: readonly BookingMoment[] = [
  {
    id: 'moment-search',
    tabLabel: 'Search',
    title: 'Search the programme',
    description:
      'Filter upcoming events by name, city venue, category, date range, and ticket budget in one view.',
    previewBadge: 'Filter active',
    previewLinePrefix: 'Live match for ',
    previewHighlight: 'NH7 Weekender',
    previewLineSuffix: ' in Pune this weekend.',
    previewFooter: '18 seats available',
    tone: 'neutral',
  },
  {
    id: 'moment-lock',
    tabLabel: 'Lock',
    title: 'Lock available seats',
    description:
      'Pick a whole number of tickets up to remaining capacity. Seat updates run atomically so events never oversell.',
    previewBadge: 'Atomic check',
    previewLinePrefix: 'Holding ',
    previewHighlight: '2 seats',
    previewLineSuffix: ' conditionally before creating your record.',
    previewFooter: '₹4,998.00 locked',
    tone: 'lowStock',
  },
  {
    id: 'moment-confirm',
    tabLabel: 'Confirm',
    title: 'Keep booking-time price',
    description:
      'Your stub stores the unit price at purchase time in whole paise so later event edits never alter your receipt.',
    previewBadge: 'Confirmed',
    previewLinePrefix: 'Stub issued at ',
    previewHighlight: 'exact paise total',
    previewLineSuffix: ' with local date and timezone.',
    previewFooter: 'Ready for entry',
    tone: 'confirmed',
  },
  {
    id: 'moment-void',
    tabLabel: 'Void',
    title: 'Cancel before doors open',
    description:
      'Cancel any confirmed booking prior to start time to mark the stub void and return every seat once.',
    previewBadge: 'Cancelled',
    previewLinePrefix: 'Ticket stamped ',
    previewHighlight: 'Void',
    previewLineSuffix: ' and seats restored to live stock immediately.',
    previewFooter: 'Seats returned',
    tone: 'cancelled',
  },
];

interface ProgrammeSlot {
  name: string;
  venue: string;
  category: Exclude<EventCategory, 'other'>;
}

const PROGRAMME_RACK: readonly ProgrammeSlot[] = [
  { name: 'NH7 Stage', venue: 'Pune', category: 'concert' },
  { name: 'React Summit', venue: 'Mumbai', category: 'conference' },
  { name: 'BLR Derby', venue: 'Bengaluru', category: 'sports' },
  { name: 'Prithvi Play', venue: 'Mumbai', category: 'theatre' },
  { name: 'Delhi Jazz', venue: 'New Delhi', category: 'concert' },
  { name: 'Cloud Forum', venue: 'Hyderabad', category: 'conference' },
  { name: 'Chennai Open', venue: 'Chennai', category: 'sports' },
  { name: 'NCPA Drama', venue: 'Mumbai', category: 'theatre' },
];

interface PassTier {
  id: string;
  label: string;
  highlight: string;
  caption: string;
}

const PASS_TIERS: readonly PassTier[] = [
  {
    id: 'free',
    label: 'Free entry',
    highlight: '₹0 community shows',
    caption: 'Reserve open auditorium talks and local showcases without a booking fee.',
  },
  {
    id: 'concerts',
    label: 'Live music',
    highlight: 'From ₹600 seats',
    caption: 'Book multi-ticket concert passes with exact paise totals settled upfront.',
  },
  {
    id: 'summits',
    label: 'Conferences',
    highlight: 'Single seat lock',
    caption: 'Hold workshop seats safely with automatic compensation if anything fails.',
  },
];

export function HomePage() {
  useDocumentTitle('Home');
  const { isAuthenticated } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState<Exclude<EventCategory, 'other'>>('concert');
  const [sampleTickets, setSampleTickets] = useState(2);
  const [activeMomentIndex, setActiveMomentIndex] = useState(0);
  const [selectedPassId, setSelectedPassId] = useState<string>('free');

  const momentRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const rawIndex = entry.target.getAttribute('data-moment-index');
            const parsed = rawIndex ? Number(rawIndex) : NaN;
            if (!Number.isNaN(parsed)) {
              setActiveMomentIndex(parsed);
            }
          }
        }
      },
      { rootMargin: '-32% 0px -48% 0px', threshold: 0.1 },
    );

    for (const node of momentRefs.current) {
      if (node) {
        observer.observe(node);
      }
    }

    return () => observer.disconnect();
  }, []);

  const activeShow =
    STAGE_SAMPLES.find((show) => show.category === selectedCategory) ?? STAGE_SAMPLES[0]!;
  const maxSelectable = Math.min(8, activeShow.seatsLeft);
  const clampedTickets = Math.min(Math.max(1, sampleTickets), maxSelectable);
  const sampleTotal = calculateTotalINR(activeShow.price, clampedTickets);
  const activeMoment = BOOKING_MOMENTS[activeMomentIndex] ?? BOOKING_MOMENTS[0]!;
  const activePass = PASS_TIERS.find((tier) => tier.id === selectedPassId) ?? PASS_TIERS[0]!;

  return (
    <div className="flex flex-col">
      <section aria-labelledby="home-hero-heading" className="relative pt-10 sm:pt-14 lg:pt-16">
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 pb-12 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:pb-16">
          <div className="lg:col-span-6">
            <h1
              id="home-hero-heading"
              className="font-display text-display font-semibold tracking-[-0.03em] text-ink"
            >
              Pick a show.
              <br />
              Lock your seat.
            </h1>

            <p className="mt-5 max-w-[42ch] text-lg font-medium leading-relaxed text-ink-2">
              Live Indian events with locked-in INR pricing and instant seat release.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/events"
                    className="hum-btn hum-btn-primary inline-flex min-h-[54px] items-center px-6 py-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-1"
                  >
                    Browse events
                  </Link>
                  <Link
                    to="/my-bookings"
                    className="hum-btn hum-btn-secondary inline-flex min-h-[54px] items-center bg-stock px-6 py-3 text-base font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-1"
                  >
                    My bookings
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="hum-btn hum-btn-primary inline-flex min-h-[54px] items-center px-6 py-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-1"
                  >
                    Create account
                  </Link>
                  <a
                    href="#four-moments"
                    className="hum-btn hum-btn-secondary inline-flex min-h-[54px] items-center bg-stock px-6 py-3 text-base font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-1"
                  >
                    See a booking
                  </a>
                </>
              )}
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 -top-4 z-10 flex h-20 w-20 -rotate-12 flex-col items-center justify-center rounded-full bg-accent-3 text-center text-xs font-semibold leading-tight text-accent-ink shadow-card"
            >
              <span>Atomic</span>
              <span>seat lock</span>
            </div>

            <div className="animate-ticket-float hum-surface relative rounded-card border border-rule p-5 sm:p-6 lg:rotate-[1deg]">
              <div className="flex flex-wrap items-center justify-between gap-3 pr-16">
                <span className="text-xs font-semibold text-muted">{activeShow.eventCode}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-2">
                  <div
                    className="h-full w-full origin-left rounded-full bg-sand duration-short ease-snap motion-safe:transition-transform motion-reduce:transition-none"
                    style={{
                      transform: `scaleX(${Math.min(1, clampedTickets / maxSelectable)})`,
                    }}
                  />
                </div>
                <span className="tabular-nums text-xs font-semibold text-muted">
                  {activeShow.seatsLeft} seats
                </span>
              </div>

              <div
                role="group"
                aria-label="Preview a printed ticket category"
                className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              >
                {STAGE_SAMPLES.map((show) => {
                  const isSelected = show.category === activeShow.category;
                  return (
                    <button
                      key={show.category}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedCategory(show.category);
                        setSampleTickets((prev) => Math.min(prev, Math.min(8, show.seatsLeft)));
                      }}
                      className={[
                        'inline-flex min-h-[48px] items-center justify-center rounded-stock border px-3 py-2.5 text-base font-semibold',
                        'motion-safe:transition-transform duration-micro ease-snap hover:-translate-y-0.5 motion-reduce:transition-none',
                        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-0',
                        show.tileClasses,
                        isSelected ? 'ring-2 ring-ink ring-offset-2 ring-offset-stock' : 'opacity-85',
                      ].join(' ')}
                    >
                      {CATEGORY_LABELS[show.category]}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 rounded-ticket border border-dashed border-rule bg-stub p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-ink">{activeShow.name}</h2>
                  <span className="tabular-nums text-lg font-semibold text-ink">
                    {formatINR(activeShow.price)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {activeShow.venue} on {activeShow.dateLabel} at {activeShow.timeLabel}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-rule pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease sample ticket count"
                      disabled={clampedTickets <= 1}
                      onClick={() => setSampleTickets((prev) => Math.max(1, prev - 1))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-field-edge bg-stock text-ink transition-colors duration-micro ease-out hover:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span
                      key={clampedTickets}
                      className="animate-stepper-tick min-w-[2.5rem] text-center tabular-nums text-lg font-semibold text-ink"
                    >
                      {clampedTickets}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase sample ticket count"
                      disabled={clampedTickets >= maxSelectable}
                      onClick={() => setSampleTickets((prev) => Math.min(maxSelectable, prev + 1))}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-field-edge bg-stock text-ink transition-colors duration-micro ease-out hover:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-muted">
                      {clampedTickets === 1
                        ? 'Total for 1 ticket'
                        : `Total for ${clampedTickets} tickets`}
                    </p>
                    <p className="tabular-nums text-lg font-semibold text-ink">
                      {formatINR(sampleTotal)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="relative overflow-hidden">
          <div className="hum-torn-top h-10 bg-hill-1" />
          <div className="border-t-4 border-mint-deep bg-mint/45 px-4 py-3">
            <div className="mx-auto flex max-w-container flex-wrap items-center justify-between gap-3 text-xs font-semibold text-accent-ink">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent ring-1 ring-ink/20" />
                Live INR pricing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent-3 ring-1 ring-ink/20" />
                Zero overselling
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent-2 ring-1 ring-ink/20" />
                Instant void release
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sand ring-1 ring-ink/20" />
                Local timezone display
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        id="four-moments"
        aria-labelledby="four-moments-heading"
        className="hum-band py-16 sm:py-24"
      >
        <div className="mx-auto max-w-container px-4 sm:px-8">
          <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2
                id="four-moments-heading"
                className="font-display text-section font-semibold text-ink"
              >
                One booking, four moments.
              </h2>
            </div>
            <div className="lg:col-span-5 lg:col-start-8">
              <p className="text-base text-ink-2">
                Pick a live event, reserve exact seat counts, lock booking-time pricing, or cancel
                anytime before start.
              </p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:sticky lg:top-24 lg:col-span-6">
              <div className="hum-surface rounded-card border border-rule p-5 sm:p-6">
                <div
                  role="group"
                  aria-label="Booking workflow steps"
                  className="mb-5 flex flex-wrap gap-2"
                >
                  {BOOKING_MOMENTS.map((moment, index) => {
                    const isActive = index === activeMomentIndex;
                    return (
                      <button
                        key={moment.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveMomentIndex(index)}
                        className={[
                          'inline-flex min-h-[44px] items-center rounded-control px-3.5 py-2 text-sm font-semibold',
                          'motion-safe:transition-colors duration-micro ease-out motion-reduce:transition-none',
                          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px',
                          isActive
                            ? 'bg-ink text-paper'
                            : 'bg-paper-2 text-ink hover:bg-stub',
                        ].join(' ')}
                      >
                        {moment.tabLabel}
                      </button>
                    );
                  })}
                </div>

                <div
                  key={activeMoment.id}
                  className="animate-step-reveal flex min-h-[230px] flex-col justify-between rounded-ticket bg-paper-2 p-6"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Badge tone={activeMoment.tone}>{activeMoment.previewBadge}</Badge>
                    <span className="tabular-nums text-xs font-semibold text-muted">
                      Step {activeMomentIndex + 1} of {BOOKING_MOMENTS.length}
                    </span>
                  </div>

                  <p className="my-6 font-display text-2xl font-semibold leading-snug text-ink sm:text-3xl">
                    {activeMoment.previewLinePrefix}
                    <mark className="hum-mark">{activeMoment.previewHighlight}</mark>
                    {activeMoment.previewLineSuffix}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="tabular-nums text-sm font-semibold text-ink-2">
                      {activeMoment.previewFooter}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMomentIndex((prev) => (prev + 1) % BOOKING_MOMENTS.length)
                      }
                      className="inline-flex min-h-[44px] items-center rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition-opacity duration-micro ease-out hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px"
                    >
                      Next moment
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-6 lg:gap-10">
              {BOOKING_MOMENTS.map((moment, index) => {
                const isActive = index === activeMomentIndex;
                return (
                  <button
                    key={moment.id}
                    ref={(el) => {
                      momentRefs.current[index] = el;
                    }}
                    type="button"
                    data-moment-index={index}
                    onClick={() => setActiveMomentIndex(index)}
                    className={[
                      'w-full rounded-card border-l-4 px-5 py-6 text-left',
                      'motion-safe:transition-[opacity,border-color,background-color] duration-short ease-snap motion-reduce:transition-none',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                      isActive
                        ? 'border-accent bg-stock opacity-100 shadow-card'
                        : 'border-rule bg-transparent opacity-60 hover:bg-stock/60 hover:opacity-90',
                    ].join(' ')}
                  >
                    <h3 className="font-display text-2xl font-semibold text-ink">{moment.title}</h3>
                    <p className="mt-2 text-base text-ink-2">{moment.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="programme-grid-heading" className="py-16 sm:py-24">
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2
              id="programme-grid-heading"
              className="font-display text-section font-semibold text-ink"
            >
              Explore every stage.
            </h2>
            <p className="mt-4 text-base text-ink-2">
              Jump directly into a category filter or inspect the entire chronological schedule in
              the events dashboard.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {STAGE_SAMPLES.map((item) => (
                <Link
                  key={item.category}
                  to={`/events?category=${item.category}`}
                  className="inline-flex min-h-[44px] items-center rounded-control border border-field-edge bg-stock px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-micro ease-out hover:bg-stub focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px"
                >
                  {CATEGORY_LABELS[item.category]}
                </Link>
              ))}
              <Link
                to="/events"
                className="inline-flex min-h-[44px] items-center rounded-control bg-ink px-4 py-2 text-sm font-semibold text-paper transition-opacity duration-micro ease-out hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px"
              >
                Browse events
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="hum-surface overflow-hidden rounded-card border border-rule">
              <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-6">
                <h3 className="font-display text-xl font-semibold text-ink">Stage programme</h3>
                <span className="text-xs font-semibold text-muted">4 live categories</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 px-6 pb-6 sm:grid-cols-4">
                {PROGRAMME_RACK.map((slot) => {
                  const stageMeta = STAGE_SAMPLES.find((item) => item.category === slot.category);
                  return (
                    <Link
                      key={slot.name}
                      to={`/events?category=${slot.category}`}
                      className="group flex flex-col justify-between gap-3 rounded-stock border border-rule bg-paper p-3.5 duration-micro ease-out hover:-translate-y-0.5 hover:border-field-edge focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-0 motion-safe:transition-transform motion-reduce:transition-none"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${stageMeta?.dotClass ?? 'bg-accent'}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-muted">
                          {CATEGORY_LABELS[slot.category]}
                        </span>
                      </div>
                      <div>
                        <p className="font-display text-sm font-semibold text-ink group-hover:text-accent-2">
                          {slot.name}
                        </p>
                        <p className="text-xs text-muted">{slot.venue}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="border-t-4 border-mint-deep bg-hill-1 px-6 py-3 text-right text-xs font-semibold text-accent-ink">
                All prices in INR
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="inventory-specs-heading" className="hum-band py-16 sm:py-24">
        <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-card bg-hill-1 p-6 sm:p-10">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="hum-surface rounded-ticket border border-rule p-5 lg:-rotate-1">
                  <div className="flex items-center justify-between gap-2">
                    <Ticket className="h-5 w-5 text-accent-2" aria-hidden="true" />
                    <Badge tone="confirmed">Confirmed</Badge>
                  </div>
                  <p className="mt-4 font-display text-lg font-semibold text-ink">
                    Prateek Kuhad Tour
                  </p>
                  <p className="mt-1 text-xs text-muted">NCPA Auditorium, Mumbai</p>
                  <p className="mt-4 border-t border-dashed border-rule pt-3 tabular-nums text-base font-semibold text-ink">
                    ₹2,900.00
                  </p>
                </div>

                <div className="hum-surface rounded-ticket border border-rule p-5 lg:translate-y-4 lg:rotate-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted">DEL-104</span>
                    <Badge tone="cancelled">Cancelled</Badge>
                  </div>
                  <p className="mt-4 font-display text-lg font-semibold text-ink line-through">
                    Indie Brass Evening
                  </p>
                  <p className="mt-1 text-xs text-muted">Kamani Auditorium, New Delhi</p>
                  <p className="mt-4 border-t border-dashed border-rule pt-3 text-xs font-semibold text-cancelled">
                    Void stamp seats returned
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <h2
              id="inventory-specs-heading"
              className="font-display text-section font-semibold text-ink"
            >
              Built for real inventory.
            </h2>

            <ol className="mt-8 divide-y divide-rule border-b border-rule">
              <li className="py-5">
                <h3 className="font-display text-lg font-semibold text-ink">Atomic seat updates</h3>
                <p className="mt-1 text-sm text-ink-2">
                  Seat deductions run in one conditional database update checking remaining stock
                  and future start time simultaneously.
                </p>
              </li>
              <li className="py-5">
                <h3 className="font-display text-lg font-semibold text-ink">
                  Fixed paise price snapshots
                </h3>
                <p className="mt-1 text-sm text-ink-2">
                  Totals compute in integer minor units and store purchase-time pricing on every
                  booking stub.
                </p>
              </li>
              <li className="py-5">
                <h3 className="font-display text-lg font-semibold text-ink">
                  Instant owner cancellation
                </h3>
                <p className="mt-1 text-sm text-ink-2">
                  Owners can void confirmed stubs before event start so seats return safely once.
                </p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="dark-band-heading" className="relative">
        <div className="hum-dark-band hum-torn-top hum-torn-bottom py-16 sm:py-24">
          <div className="mx-auto grid max-w-container grid-cols-1 items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2
                id="dark-band-heading"
                className="font-display text-section font-semibold text-paper"
              >
                Book your first show.
              </h2>

              <div
                role="group"
                aria-label="Ticket tier options"
                className="mt-6 flex flex-wrap gap-2"
              >
                {PASS_TIERS.map((tier) => {
                  const isActive = tier.id === selectedPassId;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedPassId(tier.id)}
                      className={[
                        'inline-flex min-h-[44px] items-center rounded-control px-4 py-2 text-sm font-semibold',
                        'motion-safe:transition-colors duration-micro ease-out motion-reduce:transition-none',
                        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-px',
                        isActive
                          ? 'bg-paper text-ink'
                          : 'border border-paper/30 bg-transparent text-paper hover:bg-paper/10',
                      ].join(' ')}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 space-y-2">
                <p className="text-lg font-semibold">
                  <span className="inline-block rounded-md bg-accent px-2.5 py-0.5 text-accent-ink">
                    {activePass.highlight}
                  </span>
                </p>
                <p className="text-sm text-paper/85">{activePass.caption}</p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={isAuthenticated ? '/events' : '/register'}
                  className="hum-btn hum-btn-primary inline-flex min-h-[54px] items-center px-6 py-3 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-1"
                >
                  {isAuthenticated ? 'Browse events' : 'Create account'}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 lg:col-start-8">
              <div className="hum-peel-corner hum-surface rounded-card border border-rule p-7 text-ink sm:p-8">
                <span className="inline-block rounded-full bg-paper-2 px-3 py-1 text-xs font-semibold text-ink-2">
                  Ready now
                </span>
                <h3 className="mt-4 font-display text-2xl font-semibold text-ink sm:text-3xl">
                  Your seat is ready.
                </h3>
                <p className="mt-4 rounded-control bg-mint/45 px-4 py-3 text-sm font-medium text-accent-ink">
                  Open the upcoming programme to check live availability in your local timezone.
                </p>
                <div className="mt-6">
                  <Link
                    to={isAuthenticated ? '/events' : '/login'}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper transition-opacity duration-micro ease-out hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px"
                  >
                    {isAuthenticated ? 'Open schedule' : 'Sign in'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-hidden="true" className="overflow-hidden pt-12">
        <div className="mx-auto max-w-container px-4 sm:px-8">
          <p className="select-none font-display text-[clamp(3.25rem,11vw,9.75rem)] font-semibold leading-[0.86] tracking-[-0.04em] text-accent drop-shadow-[0_6px_0_var(--color-accent-deep)]">
            Box Office
          </p>
        </div>
        <div className="h-5 border-t-4 border-mint-deep bg-mint/55" />
      </section>
    </div>
  );
}

export default HomePage;
