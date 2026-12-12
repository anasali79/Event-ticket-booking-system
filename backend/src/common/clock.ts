/**
 * Time provider abstraction so services and tests remain deterministic without reading global clock directly.
 */
export interface Clock {
  /**
   * Returns the current point in time as a Date instance.
   */
  now(): Date;
}

/**
 * Production clock backed by the host system clock.
 */
export class SystemClock implements Clock {
  /**
   * Returns the current UTC timestamp as a Date.
   */
  public now(): Date {
    return new Date();
  }
}

/**
 * Deterministic test double for Clock whose timestamp only changes when explicitly moved.
 */
export class FixedClock implements Clock {
  private currentMs: number;

  /**
   * Initializes the clock at a fixed timestamp.
   *
   * @param initialDate - Starting point in time.
   */
  constructor(initialDate: Date) {
    this.currentMs = initialDate.getTime();
  }

  /**
   * Returns a fresh Date copy at the configured timestamp to prevent caller mutation.
   */
  public now(): Date {
    return new Date(this.currentMs);
  }

  /**
   * Sets the clock to a new fixed timestamp.
   *
   * @param nextDate - New point in time.
   */
  public setTime(nextDate: Date): void {
    this.currentMs = nextDate.getTime();
  }

  /**
   * Advances the clock forward (or backward with negative values) by the given milliseconds.
   *
   * @param ms - Milliseconds offset to apply.
   */
  public advanceMs(ms: number): void {
    this.currentMs += ms;
  }
}
