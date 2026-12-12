# Backend Test & Coverage Report

Generated: 2026-12-12T15:02:28.211Z

## Summary

- **Overall Status**: PASS
- **Test Suites**: 29 passed, 0 failed, 29 total
- **Tests**: 219 passed, 0 failed, 219 total
- **Coverage Gate**: Statements >= 90%, Branches >= 85%, Functions >= 90%, Lines >= 90%

## Overall Coverage

| Metric | Coverage | Threshold |
| --- | --- | --- |
| Statements | 100.00% (664/664) | 90% |
| Branches | 100.00% (247/247) | 85% |
| Functions | 100.00% (146/146) | 90% |
| Lines | 100.00% (660/660) | 90% |

## Test Suites

| Suite | Status | Passed / Total | Failed | Duration |
| --- | --- | --- | --- | --- |
| `tests/integration/auth.integration.test.ts` | PASS | 9/9 | 0 | 4.68s |
| `tests/integration/bookings.book.integration.test.ts` | PASS | 10/10 | 0 | 9.35s |
| `tests/integration/bookings.meAndCancel.integration.test.ts` | PASS | 10/10 | 0 | 12.22s |
| `tests/integration/database.integration.test.ts` | PASS | 3/3 | 0 | 3.02s |
| `tests/integration/events.addSeats.integration.test.ts` | PASS | 8/8 | 0 | 6.71s |
| `tests/integration/events.integration.test.ts` | PASS | 15/15 | 0 | 9.23s |
| `tests/integration/events.search.integration.test.ts` | PASS | 9/9 | 0 | 7.92s |
| `tests/integration/security.integration.test.ts` | PASS | 6/6 | 0 | 4.74s |
| `tests/unit/app.test.ts` | PASS | 4/4 | 0 | 0.61s |
| `tests/unit/auth/adminSeeder.test.ts` | PASS | 3/3 | 0 | 0.52s |
| `tests/unit/auth/auth.service.test.ts` | PASS | 5/5 | 0 | 0.46s |
| `tests/unit/auth/passwordHasher.test.ts` | PASS | 3/3 | 0 | 0.13s |
| `tests/unit/auth/tokenService.test.ts` | PASS | 6/6 | 0 | 0.18s |
| `tests/unit/auth/validators.test.ts` | PASS | 7/7 | 0 | 0.61s |
| `tests/unit/bookings/booking.service.test.ts` | PASS | 21/21 | 0 | 0.43s |
| `tests/unit/bookings/booking.validators.test.ts` | PASS | 3/3 | 0 | 0.57s |
| `tests/unit/common/asyncHandler.test.ts` | PASS | 2/2 | 0 | 0.64s |
| `tests/unit/common/clock.test.ts` | PASS | 3/3 | 0 | 0.14s |
| `tests/unit/common/errors.test.ts` | PASS | 6/6 | 0 | 0.15s |
| `tests/unit/common/money.test.ts` | PASS | 2/2 | 0 | 0.13s |
| `tests/unit/common/mongoErrors.test.ts` | PASS | 4/4 | 0 | 0.13s |
| `tests/unit/common/validation.test.ts` | PASS | 2/2 | 0 | 0.41s |
| `tests/unit/config/database.test.ts` | PASS | 5/5 | 0 | 0.41s |
| `tests/unit/config/env.test.ts` | PASS | 4/4 | 0 | 0.14s |
| `tests/unit/events/event.service.test.ts` | PASS | 26/26 | 0 | 0.55s |
| `tests/unit/events/event.validators.test.ts` | PASS | 21/21 | 0 | 0.64s |
| `tests/unit/events/eventSearchFilter.test.ts` | PASS | 10/10 | 0 | 0.12s |
| `tests/unit/middleware/auth.middleware.test.ts` | PASS | 6/6 | 0 | 0.77s |
| `tests/unit/middleware/errorHandler.test.ts` | PASS | 6/6 | 0 | 0.64s |

## Per-File Coverage

| File | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `src/app.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/asyncHandler.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/clock.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/constants.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/errors.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/money.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/mongoErrors.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/common/validation.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/config/database.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/config/env.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware/authenticate.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware/authorize.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware/errorHandler.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware/validate.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/adminSeeder.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/auth.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/auth.routes.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/auth.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/passwordHasher.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/tokenService.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/auth/validators.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.routes.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/bookings/booking.validators.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.routes.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.validators.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventSearchFilter.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
