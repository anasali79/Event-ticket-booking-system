import type { ReactNode } from 'react';

export interface PerforatedTicketProps {
  main: ReactNode;
  stub: ReactNode;
  media?: ReactNode;
  layout?: 'horizontal' | 'vertical';
  className?: string;
  stubWidthClassName?: string;
  muted?: boolean;
}

/**
 * Reusable printed-ticket frame splitting optional cover media, event content (`bg-stock`),
 * and stub (`bg-stub`) with a dashed perforation rule and half-circle punch notches.
 */
export function PerforatedTicket({
  main,
  stub,
  media,
  layout = 'horizontal',
  className = '',
  stubWidthClassName = 'sm:w-56',
  muted = false,
}: PerforatedTicketProps) {
  const isVertical = layout === 'vertical';

  return (
    <article
      className={[
        'hum-surface relative flex flex-col overflow-hidden rounded-ticket border border-rule',
        isVertical ? 'h-full' : 'sm:flex-row',
        muted ? 'opacity-85' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {media ? <div className="w-full shrink-0">{media}</div> : null}

      <div className={isVertical ? 'min-w-0 flex-1 bg-stock p-4 sm:p-5' : 'min-w-0 flex-1 bg-stock p-5 sm:p-6'}>
        {main}
      </div>

      <div
        className={[
          'relative flex flex-col justify-between gap-4 border-t border-dashed border-rule bg-stub',
          isVertical
            ? 'p-4 sm:p-5'
            : `p-5 sm:shrink-0 sm:border-l sm:border-t-0 ${stubWidthClassName}`,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span
          aria-hidden="true"
          className={
            isVertical
              ? 'pointer-events-none absolute -left-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper'
              : 'pointer-events-none absolute -left-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper sm:hidden'
          }
        />
        <span
          aria-hidden="true"
          className={
            isVertical
              ? 'pointer-events-none absolute -right-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper'
              : 'pointer-events-none absolute -right-2 -top-2 h-4 w-4 rounded-full border border-rule bg-paper sm:hidden'
          }
        />
        {!isVertical ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-2 -top-2 hidden h-4 w-4 rounded-full border border-rule bg-paper sm:block"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2 -left-2 hidden h-4 w-4 rounded-full border border-rule bg-paper sm:block"
            />
          </>
        ) : null}
        {stub}
      </div>
    </article>
  );
}
