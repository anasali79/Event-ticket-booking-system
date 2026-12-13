import { Skeleton } from '../ui/Skeleton';

/**
 * Shared 4-column loading skeleton matching portrait perforated event cards.
 */
export function EventsSkeletonGrid() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading events"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {[0, 1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="hum-surface flex flex-col overflow-hidden rounded-ticket border border-rule"
        >
          <Skeleton className="aspect-[16/9] w-full rounded-none" />
          <div className="flex-1 space-y-3 bg-stock p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="space-y-3 border-t border-dashed border-rule bg-stub p-4">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
