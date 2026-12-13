# Backend Test & Coverage Report

Generated: 2026-12-13T15:29:20.954Z

## Summary

- **Overall Status**: PASS
- **Test Suites**: 32 passed, 0 failed, 32 total
- **Tests**: 234 passed, 0 failed, 234 total
- **Coverage Gate**: Statements >= 90%, Branches >= 85%, Functions >= 90%, Lines >= 90%

## Overall Coverage

| Metric | Coverage | Threshold |
| --- | --- | --- |
| Statements | 100.00% (771/771) | 90% |
| Branches | 99.64% (281/282) | 85% |
| Functions | 100.00% (163/163) | 90% |
| Lines | 100.00% (766/766) | 90% |

## Test Suites

| Suite | Status | Passed / Total | Failed | Duration |
| --- | --- | --- | --- | --- |
| `tests/integration/auth.integration.test.ts` | PASS | 9/9 | 0 | 6.91s |
| `tests/integration/bookings.book.integration.test.ts` | PASS | 10/10 | 0 | 11.04s |
| `tests/integration/bookings.meAndCancel.integration.test.ts` | PASS | 10/10 | 0 | 10.37s |
| `tests/integration/database.integration.test.ts` | PASS | 3/3 | 0 | 3.76s |
| `tests/integration/events.addSeats.integration.test.ts` | PASS | 8/8 | 0 | 8.08s |
| `tests/integration/events.imageUpload.integration.test.ts` | PASS | 2/2 | 0 | 6.14s |
| `tests/integration/events.integration.test.ts` | PASS | 15/15 | 0 | 13.11s |
| `tests/integration/events.search.integration.test.ts` | PASS | 8/8 | 0 | 8.52s |
| `tests/integration/security.integration.test.ts` | PASS | 6/6 | 0 | 5.50s |
| `tests/unit/app.test.ts` | PASS | 7/7 | 0 | 0.82s |
| `tests/unit/auth/adminSeeder.test.ts` | PASS | 3/3 | 0 | 0.45s |
| `tests/unit/auth/auth.service.test.ts` | PASS | 5/5 | 0 | 0.56s |
| `tests/unit/auth/passwordHasher.test.ts` | PASS | 3/3 | 0 | 0.13s |
| `tests/unit/auth/tokenService.test.ts` | PASS | 6/6 | 0 | 0.21s |
| `tests/unit/auth/validators.test.ts` | PASS | 7/7 | 0 | 0.65s |
| `tests/unit/bookings/booking.service.test.ts` | PASS | 21/21 | 0 | 0.45s |
| `tests/unit/bookings/booking.validators.test.ts` | PASS | 3/3 | 0 | 0.61s |
| `tests/unit/common/asyncHandler.test.ts` | PASS | 2/2 | 0 | 0.59s |
| `tests/unit/common/clock.test.ts` | PASS | 3/3 | 0 | 0.13s |
| `tests/unit/common/errors.test.ts` | PASS | 6/6 | 0 | 0.14s |
| `tests/unit/common/money.test.ts` | PASS | 2/2 | 0 | 0.14s |
| `tests/unit/common/mongoErrors.test.ts` | PASS | 4/4 | 0 | 0.12s |
| `tests/unit/common/validation.test.ts` | PASS | 2/2 | 0 | 0.51s |
| `tests/unit/config/database.test.ts` | PASS | 5/5 | 0 | 0.36s |
| `tests/unit/config/env.test.ts` | PASS | 4/4 | 0 | 0.17s |
| `tests/unit/events/event.service.test.ts` | PASS | 27/27 | 0 | 0.41s |
| `tests/unit/events/event.validators.test.ts` | PASS | 23/23 | 0 | 0.80s |
| `tests/unit/events/eventImage.service.test.ts` | PASS | 4/4 | 0 | 0.43s |
| `tests/unit/events/eventSearchFilter.test.ts` | PASS | 10/10 | 0 | 0.14s |
| `tests/unit/events/eventSeeder.test.ts` | PASS | 3/3 | 0 | 0.11s |
| `tests/unit/middleware/auth.middleware.test.ts` | PASS | 6/6 | 0 | 0.85s |
| `tests/unit/middleware/errorHandler.test.ts` | PASS | 7/7 | 0 | 0.53s |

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
| `src/modules/events/event.repository.ts` | 100.00% | 96.87% | 100.00% | 100.00% |
| `src/modules/events/event.routes.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/event.validators.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventImage.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventImage.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventImage.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventImage.service.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventSearchFilter.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/events/eventSeeder.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.model.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/modules/users/user.repository.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
