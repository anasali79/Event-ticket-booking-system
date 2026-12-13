import { describe, expect, it } from 'vitest';
import { calculateTotalINR, formatINR } from './currency';

describe('currency utilities', () => {
  it('should format positive INR amounts with Indian grouping and two decimals when non-zero', () => {
    expect(formatINR(1999.5)).toBe('₹1,999.50');
    expect(formatINR(125000)).toBe('₹1,25,000.00');
    expect(formatINR(750)).toBe('₹750.00');
  });

  it('should return Free when ticket price is zero', () => {
    expect(formatINR(0)).toBe('Free');
  });

  it('should return ₹0.00 when given a non-finite or negative input', () => {
    expect(formatINR(Number.NaN)).toBe('₹0.00');
    expect(formatINR(-50)).toBe('₹0.00');
  });

  it('should compute exact booking totals in minor units without floating-point drift', () => {
    expect(calculateTotalINR(19.99, 3)).toBe(59.97);
    expect(calculateTotalINR(1499.5, 3)).toBe(4498.5);
    expect(calculateTotalINR(0, 4)).toBe(0);
  });
});
