# Backend Test & Coverage Report

Generated: 2026-12-13T13:36:59.021Z

## Summary

- **Overall Status**: PASS
- **Test Suites**: 30 passed, 0 failed, 30 total
- **Tests**: 224 passed, 0 failed, 224 total
- **Coverage Gate**: Statements >= 90%, Branches >= 85%, Functions >= 90%, Lines >= 90%

## Overall Coverage

| Metric | Coverage | Threshold |
| --- | --- | --- |
| Statements | 100.00% (690/690) | 90% |
| Branches | 100.00% (250/250) | 85% |
| Functions | 100.00% (150/150) | 90% |
| Lines | 100.00% (686/686) | 90% |

## Test Suites

| Suite | Status | Passed / Total | Failed | Duration |
| --- | --- | --- | --- | --- |
| `tests/integration/auth.integration.test.ts` | PASS | 9/9 | 0 | 5.26s |
| `tests/integration/bookings.book.integration.test.ts` | PASS | 10/10 | 0 | 10.64s |
| `tests/integration/bookings.meAndCancel.integration.test.ts` | PASS | 10/10 | 0 | 11.07s |
| `tests/integration/database.integration.test.ts` | PASS | 3/3 | 0 | 3.18s |
| `tests/integration/events.addSeats.integration.test.ts` | PASS | 8/8 | 0 | 7.16s |
| `tests/integration/events.integration.test.ts` | PASS | 15/15 | 0 | 14.48s |
| `tests/integration/events.search.integration.test.ts` | PASS | 8/8 | 0 | 7.88s |
| `tests/integration/security.integration.test.ts` | PASS | 6/6 | 0 | 4.19s |
| `tests/unit/app.test.ts` | PASS | 7/7 | 0 | 0.84s |
| `tests/unit/auth/adminSeeder.test.ts` | PASS | 3/3 | 0 | 0.63s |
| `tests/unit/auth/auth.service.test.ts` | PASS | 5/5 | 0 | 0.56s |
| `tests/unit/auth/passwordHasher.test.ts` | PASS | 3/3 | 0 | 0.14s |
| `tests/unit/auth/tokenService.test.ts` | PASS | 6/6 | 0 | 0.24s |
| `tests/unit/auth/validators.test.ts` | PASS | 7/7 | 0 | 0.72s |
| `tests/unit/bookings/booking.service.test.ts` | PASS | 21/21 | 0 | 0.57s |
| `tests/unit/bookings/booking.validators.test.ts` | PASS | 3/3 | 0 | 0.72s |
| `tests/unit/common/asyncHandler.test.ts` | PASS | 2/2 | 0 | 0.57s |
| `tests/unit/common/clock.test.ts` | PASS | 3/3 | 0 | 0.21s |
| `tests/unit/common/errors.test.ts` | PASS | 6/6 | 0 | 0.14s |
| `tests/unit/common/money.test.ts` | PASS | 2/2 | 0 | 0.14s |
| `tests/unit/common/mongoErrors.test.ts` | PASS | 4/4 | 0 | 0.14s |
| `tests/unit/common/validation.test.ts` | PASS | 2/2 | 0 | 0.60s |
| `tests/unit/config/database.test.ts` | PASS | 5/5 | 0 | 0.48s |
| `tests/unit/config/env.test.ts` | PASS | 4/4 | 0 | 0.15s |
| `tests/unit/events/event.service.test.ts` | PASS | 26/26 | 0 | 0.49s |
| `tests/unit/events/event.validators.test.ts` | PASS | 21/21 | 0 | 0.79s |
| `tests/unit/events/eventSearchFilter.test.ts` | PASS | 10/10 | 0 | 0.14s |
| `tests/unit/events/eventSeeder.test.ts` | PASS | 3/3 | 0 | 1.07s |
| `tests/unit/middleware/auth.middleware.test.ts` | PASS | 6/6 | 0 | 1.00s |
| `tests/unit/middleware/errorHandler.test.ts` | PASS | 6/6 | 0 | 0.67s |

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
| `src/modules/events/eventSeeder.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
