import { calculateTotalPrice } from '../../../src/common/money';

describe('calculateTotalPrice', () => {
  it('should compute exact totals in integer minor units without floating-point drift', () => {
    expect(calculateTotalPrice(19.99, 3)).toBe(59.97);
    expect(calculateTotalPrice(0.1, 3)).toBe(0.3);
    expect(calculateTotalPrice(0.1, 7)).toBe(0.7);
    expect(calculateTotalPrice(299.95, 4)).toBe(1199.8);
    expect(calculateTotalPrice(0, 5)).toBe(0);
    expect(calculateTotalPrice(1_000_000, 100_000)).toBe(100_000_000_000);
  });

  it('should reject negative or non-finite prices and non-positive or non-integer ticket counts', () => {
    expect(() => calculateTotalPrice(-1, 2)).toThrow();
    expect(() => calculateTotalPrice(Number.NaN, 2)).toThrow();
    expect(() => calculateTotalPrice(Number.POSITIVE_INFINITY, 2)).toThrow();
    expect(() => calculateTotalPrice(10, 0)).toThrow();
    expect(() => calculateTotalPrice(10, -2)).toThrow();
    expect(() => calculateTotalPrice(10, 1.5)).toThrow();
  });
});
