const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an INR amount with Indian digit grouping (`en-IN`), returning `'Free'` when price is `0`.
 */
export function formatINR(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    return inrFormatter.format(0);
  }
  if (amount === 0) {
    return 'Free';
  }
  return inrFormatter.format(amount);
}

/**
 * Computes exact booking total in integer minor units (paise) to match backend rounding.
 */
export function calculateTotalINR(pricePerTicket: number, tickets: number): number {
  if (!Number.isFinite(pricePerTicket) || pricePerTicket < 0 || !Number.isInteger(tickets) || tickets < 0) {
    return 0;
  }
  const unitPaise = Math.round(pricePerTicket * 100);
  return (unitPaise * tickets) / 100;
}
