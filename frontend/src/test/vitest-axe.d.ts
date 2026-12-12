/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import type { AxeMatchers } from 'vitest-axe/matchers';

declare module 'vitest' {
  interface Assertion<T = any> {
    toHaveNoViolations(): ReturnType<AxeMatchers['toHaveNoViolations']>;
  }
  interface AsymmetricMatchersContaining {
    toHaveNoViolations(): ReturnType<AxeMatchers['toHaveNoViolations']>;
  }
}
