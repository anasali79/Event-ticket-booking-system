# AI Usage Log

This log records AI assistance phase by phase for transparency and reflection.

## Template Entry

- **Phase**: Phase X — <Title>
- **Date**: YYYY-MM-DD
- **What AI generated**: <Files, tests, boilerplate, or plans drafted with AI>
- **What I reviewed or changed**: <Checks run, corrections made, or decisions overridden>
- **What I learned**: <Key technical or process takeaways>

---

## Phase 0 — Repository Bootstrap

- **Phase**: Phase 0 — Repository bootstrap
- **Date**: 2026-12-12
- **What AI generated**: Installed `nutlope/hallmark` globally as requested, initialized the Git repository and `origin` remote, created `.agents/rules/project-rules.md`, monorepo skeleton folders (`backend/`, `frontend/`, `docs/`, `docs/screenshots/`, `prompts/.gitkeep`), `.gitignore`, `.editorconfig`, `docker-compose.yml`, `README.md` skeleton, and `docs/AI_USAGE_LOG.md`.
- **What I reviewed or changed**: Flagged the rule conflict between `nutlope/hallmark` / animated UI and `design-kit` (`design-rules.md` + `DESIGN_BRIEF.md`) before moving forward, and left `design-kit/` uncommitted pending user decision.
- **What I learned**: Checking rule conflicts early prevents rework in later frontend phases; explicit git staging keeps untracked design-kit files separate until approved.


## Phase 1 — Backend Foundation

- **Phase**: Phase 1 — Backend foundation
- **Date**: 2026-12-12
- **What AI generated**: Backend tooling (`package.json`, `tsconfig.json`, `jest.config.cjs`, `eslint.config.mjs`, `.prettierrc`, `.env.example`), unit/integration tests and implementations for `env`, `errors`, `constants`, `clock`, `errorHandler`, `asyncHandler`, `app`, `database`, and `server.ts`.
- **What I reviewed or changed**: Configured MongoDB Atlas connection strings in `backend/.env`; reviewed the Supertest CORS test catch (`origin` string vs array), diagnosed the Windows Node.js `c-ares` `querySrv ECONNREFUSED` issue (`127.0.0.1` loopback DNS fallback for `mongodb+srv://`), and addressed the initial 73.52% branch coverage gap until all suites reached 100%.
- **What I learned**: Passing a single string to `cors({ origin })` echoes it unconditionally instead of allow-list filtering; Node.js `c-ares` on Windows can fail `mongodb+srv://` lookups unless non-loopback DNS servers are present; coverage gates catch unreachable branches early.


## Phase 2 — Authentication & Authorisation

- **Phase**: Phase 2 — Authentication and authorisation
- **Date**: 2026-12-12
- **What AI generated**: Password hashing (`BcryptPasswordHasher`), deterministic `Clock`-based JWT service (`JwtTokenService`), Zod validators (`registerSchema`, `loginSchema`, `passwordRuleSchema`) + `validateBody`, Mongoose `UserModel` + `MongoUserRepository`, `AuthService`, `AuthController`, `createAuthRouter` with configurable rate limiting, `authenticate`/`authorize` middleware, `seedAdmin` + `seed-admin.ts`, and unit/integration test suites.
- **What I reviewed or changed**: Verified `express-rate-limit` named export (`rateLimit`) to remove deprecation warning; ensured `JwtTokenService` passes explicit `iat`/`exp` and `clockTimestamp` from `Clock` rather than wall-clock `Date.now()`; caught that Supertest trims trailing spaces from `Bearer   `, tightened `authenticate` with `/^Bearer\s+(\S+)$/`, extracted shared `toPublicUser`, and verified real MongoDB `11000` unique-index duplicate conflict + idempotent `npm run seed:admin`.
- **What I learned**: HTTP header normalization trims trailing whitespace before Express sees `Authorization`; testing `MongoUserRepository.create` directly against MongoDB verifies the unique-index race fallback even when service-level `findByEmail` catches sequential duplicates first.


## Phase 3 — Events CRUD

- **Phase**: Phase 3 — Events: create, list upcoming, update, delete
- **Date**: 2026-12-12
- **What AI generated**: Delegated via `tdd-backend-engineer` subagent: `src/common/validation.ts`, `src/common/mongoErrors.ts`, `EventModel`, `MongoEventRepository`, `event.validators.ts`, `EventService`, `EventController`, `createEventsRouter`, `FakeEventRepository`, and unit + real MongoDB integration tests.
- **What I reviewed or changed**: Enforced `eventCode` trim/uppercase normalization, unique index race handling (`11000` -> `409 DUPLICATE_EVENT_CODE`), `seatsAvailable` rejection on `PUT`, unchanged-past-`dateTime` preservation on partial update, and shared duplicate-key helper refactoring across user and event repositories.
- **What I learned**: Using `Number(value.toFixed(2)) === value` avoids IEEE-754 decimal pitfalls (`19.99 * 100`) when validating currency precision; initializing Mongoose indexes (`EventModel.init()`) before parallel integration tests guarantees deterministic duplicate-key testing.

## Phase 4 — Events Search

- **Phase**: Phase 4 — `GET /api/events/search`
- **Date**: 2026-12-12
- **What AI generated**: Delegated via `tdd-backend-engineer` subagent: pure `buildEventSearchFilter` + `escapeRegExp`, `eventSearchQuerySchema`, `validateQuery`, `EventRepository.search`, `EventService.searchEvents`, `EventController.search`, `/search` route ordering before `/:id`, and unit + integration tests.
- **What I reviewed or changed**: Verified literal regex escaping (`.*`, `(`), rejection of query-operator injection (`name[$ne]=x`), real calendar date validation (`YYYY-MM-DD` inclusive day boundaries vs full ISO timestamps), default upcoming-only filtering when no date filter is given, and past-event visibility when a date range is supplied.
- **What I learned**: Extracting Mongo query construction into a pure function (`buildEventSearchFilter`) makes complex filter combinations fast to unit-test without database setup while integration tests verify route ordering and query execution.

## Phase 5 — Add Seats

- **Phase**: Phase 5 — `POST /api/events/:id/add-seats`
- **Date**: 2026-12-12
- **What AI generated**: Delegated via `tdd-backend-engineer` subagent: `addSeatsSchema`, atomic conditional `$inc` `MongoEventRepository.addSeats`, `EventService.addSeats`, `EventController.addSeats`, admin route guard, and unit + 10-way concurrent integration tests.
- **What I reviewed or changed**: Verified conditional `seatsAvailable <= 100000 - seats` filter inside a single `findOneAndUpdate` call (distinguishing `404 EVENT_NOT_FOUND` vs `400` cap exceeded without read-modify-write races) and extracted shared `seatCountSchema` / `assertValidSeatsCount` helpers.
- **What I learned**: Combining `$inc` with an upper-bound predicate in one `findOneAndUpdate` statement prevents both lost updates and overshooting the 100,000-seat limit under concurrent requests without needing multi-document transactions.


## Phase 6 — Ticket Booking Core & Event Delete Guard

- **Phase**: Phase 6 — `POST /api/events/:id/book` and delete protection
- **Date**: 2026-12-12
- **What AI generated**: Delegated via `backend-coordinator`: `src/common/money.ts`, `BookingModel`, `MongoBookingRepository`, `booking.validators.ts` (`INVALID_TICKET_COUNT`), `BookingService.book` with seat-release compensation, atomic conditional `reserveSeats` in `EventRepository`, `EventService.deleteEvent` booking guard (`EVENT_HAS_BOOKINGS`), and unit + concurrency integration tests.
- **What I reviewed or changed**: Verified integer minor-unit arithmetic (`19.99 * 3 = 59.97`, `0.1 * 3 = 0.3`), ensured `validateBody` emits `INVALID_TICKET_COUNT` rather than generic `VALIDATION_ERROR`, tested 10-way parallel oversell prevention on 5 seats, and extracted `unwrapReservedEvent`.
- **What I learned**: Conditional `findOneAndUpdate` (`seatsAvailable >= tickets && dateTime > now`) guarantees zero overselling without multi-document transactions when paired with compensating seat restoration on downstream failure.

## Phase 7 — My Bookings & Cancellation

- **Phase**: Phase 7 — `GET /api/bookings/me` and `POST /api/bookings/:id/cancel`
- **Date**: 2026-12-12
- **What AI generated**: `BookingService.listMyBookings` (newest-first with batched event summaries and `Clock`-computed `canCancel`), `BookingService.cancelBooking` (ownership, start-boundary, idempotency, atomic `claimCancellation`, and `revertCancellation` compensation), HTTP routes, and unit + integration tests.
- **What I reviewed or changed**: Caught test-clock drift past the 1-day JWT TTL in `bookings.meAndCancel.integration.test.ts` and adjusted future fixture offsets within the token window; reviewed two-way parallel cancellation race tests and extracted `assertCancellableBooking` / `releaseSeatsWithCompensation`.
- **What I learned**: Claiming cancellation atomically (`status: 'confirmed' -> 'cancelled'`) before returning seats prevents double seat refunds under concurrent cancel requests.

## Phase 8 — Backend Hardening, API Docs & Test Report

- **Phase**: Phase 8 — Security hardening, `docs/API.md`, and `docs/TEST_REPORT.md`
- **Date**: 2026-12-12
- **What AI generated**: Security integration suite (`helmet`, strict CORS, 10kb `413 PAYLOAD_TOO_LARGE`, rate limiting, NoSQL operator rejection, prod 500 stack redaction), `morgan` logging disabled in `test`, `docs/API.md`, `scripts/generate-test-report.mjs`, and `docs/TEST_REPORT.md`.
- **What I reviewed or changed**: Extracted shared `formatZodIssues`, segregated `BookingEventStore` per ISP, verified all 35 `backend/src` files hit 100.00% coverage across 29 suites (219 tests), and ran `npm run lint`, `npm run build`, and `npm run test:cov` directly before pushing.
- **What I learned**: Generating `docs/TEST_REPORT.md` directly from Jest JSON output keeps reported coverage numbers verifiable and synchronized with the real test suite.


## Phase 9A — Design Direction

- **Phase**: Phase 9A — Design direction (`docs/DESIGN.md`)
- **Date**: 2026-12-13
- **What AI generated**: Delegated initial authoring via `frontend-coordinator` (`docs/DESIGN.md`) combining `docs/DESIGN_BRIEF.md` and `hallmark` skill Floor gates.
- **What I reviewed or changed**: Selected Chalk Paper / Ticket Stock / Stub Wash / Carbon Ink / Peacock Teal palette with verified WCAG AA contrast ratios, self-hosted `Antonio` (`700`) + `IBM Plex Sans` (`400`, `600`) with INR `₹` support, printed-ticket perforation wireframes, and restrained `transform`/`opacity` motion rules.
- **What I learned**: Locking named hex tokens, typography, and copy vocabulary in `docs/DESIGN.md` before writing components prevents generic template drift and passes automated `sloplint` checks cleanly.

## Phase 9 — Frontend Foundation

- **Phase**: Phase 9 — Vite, React, Tailwind tokens, utils, API client, UI kit, and layout
- **Date**: 2026-12-13
- **What AI generated**: Frontend Vite/Tailwind/Vitest setup, `types/api.ts`, `currency`/`datetime`/`storage` utils, `errors.ts`, Axios interceptors + endpoint wrappers, `AuthContext`, `ProtectedRoute`/`AdminRoute`, UI primitives (`Button`, `Input`, `Modal` focus trap, `Toast`, `Badge`, `Skeleton`, `EmptyState`), `Navbar`, `AppLayout`, and lazy router.
- **What I reviewed or changed**: Added `@testing-library/dom` peer dependency for React Testing Library v16, scoped Axios 401 session-clear redirects to non-auth endpoints so login errors render inline, and removed the looping `skeleton-pulse` animation per `DESIGN_BRIEF.md`.
- **What I learned**: Disabling `localStorage` throws in unit tests verifies session fallback paths, and keeping context stores separate from component files satisfies React Fast Refresh lint rules cleanly.

## Phase 10 — Register & Login Pages

- **Phase**: Phase 10 — `LoginPage` and `RegisterPage`
- **Date**: 2026-12-13
- **What AI generated**: Shared centred `AuthShell`, `LoginPage` and `RegisterPage` forms with live password checklist, show/hide toggle, inline 401/409 handling, and `vitest-axe` accessibility tests.
- **What I reviewed or changed**: Moved `data-met` attributes directly onto checklist text nodes to match RTL queries cleanly, verified `{ name, email, password }` payload omits `role`, and confirmed zero `vitest-axe` violations and zero `sloplint` warnings across all 31 files.
- **What I learned**: Placing `noValidate` on auth forms ensures custom accessible inline error messages and `aria-describedby` associations appear predictably across browsers.


## Phase 11 — Dashboard & Search/Filter UI

- **Phase**: Phase 11 — Dashboard upcoming programme and URL-synced search/filters
- **Date**: 2026-12-13
- **What AI generated**: Delegated via `tdd-frontend-engineer`: `PerforatedTicket`, `EventTicket`, `EventProgramme`, `SearchFilters`, `eventFilters.ts`, `useEvents`, `DashboardPage`, and Vitest + `vitest-axe` suites.
- **What I reviewed or changed**: Verified injected `now` clock checks for `Event started` vs `Sold out`, 300ms debounced text/price inputs with fake timers, URL query-param synchronization, stale-request suppression, and extracted shared `PerforatedTicket` shell.
- **What I learned**: Injecting `now` into UI date-grouping and ticket components keeps date-boundary tests deterministic across timezones.

## Phase 12 — Booking Modal UI

- **Phase**: Phase 12 — `BookTicketsModal` and `BookingConfirmationTicket`
- **Date**: 2026-12-13
- **What AI generated**: `bookingValidation.ts`, `BookTicketsModal`, `BookingConfirmationTicket`, Dashboard booking integration, and Vitest + `vitest-axe` suites.
- **What I reviewed or changed**: Verified live minor-unit INR total (`19.99 * 3 = ₹59.97`), double-submit guard, immediate dashboard `seatsAvailable` update on confirmation, `409 INSUFFICIENT_SEATS` / `EVENT_ALREADY_STARTED` refresh handling, and extracted `BookingConfirmationTicket`.
- **What I learned**: Mirroring backend integer-paise calculation on the frontend prevents total mismatch before and after booking confirmation.

## Phase 13 — My Bookings UI

- **Phase**: Phase 13 — `MyBookingsPage`, `BookingTicket`, and `CancelBookingModal`
- **Date**: 2026-12-13
- **What AI generated**: Delegated via `tdd-frontend-engineer`: `BookingTicket`, `CancelBookingModal`, `useMyBookings`, `MyBookingsPage`, and 21 Vitest + `vitest-axe` tests.
- **What I reviewed or changed**: Verified newest-first sorting, `Void` cancelled ticket stub styling, conditional `Cancel booking` visibility (`confirmed && canCancel && !isPast(dateTime, now)`), `All / Confirmed / Cancelled` filter chips, and in-place cancellation + `409` list refresh.
- **What I learned**: Reusing `PerforatedTicket` across Dashboard and My Bookings keeps the visual motif consistent while isolating cancellation confirmation rules.

## Phase 14 — Admin Events UI

- **Phase**: Phase 14 — `AdminEventsPage`, `EventFormModal`, `AddSeatsModal`, and `DeleteEventModal`
- **Date**: 2026-12-13
- **What AI generated**: Delegated via `tdd-frontend-engineer`: `eventValidation.ts`, `useAdminEvents`, `EventFormModal` (create + partial PUT), `AddSeatsModal`, `DeleteEventModal`, `AdminEventsPage` (desktop table + mobile cards), and 21 Vitest + `vitest-axe` tests.
- **What I reviewed or changed**: Verified `eventCode` auto-uppercase, `seatsAvailable` read-only on edit, partial `PUT` sending changed fields only, inline `409 DUPLICATE_EVENT_CODE` error under `eventCode`, and `409 EVENT_HAS_BOOKINGS` explanation on delete.
- **What I learned**: Computing a shallow diff against initial event values ensures partial `PUT` requests never accidentally re-validate unchanged past `dateTime` or touch `seatsAvailable`.

## Phase 15 — Design Polish, Dark Mode, Accessibility & Responsiveness

- **Phase**: Phase 15 — Favicon, `[data-theme="dark"]`, `useDocumentTitle`, touch targets, and anti-slop cleanup
- **Date**: 2026-12-13
- **What AI generated**: `public/favicon.svg`, `ThemeContext`/`useTheme` + dark mode tokens, `useDocumentTitle`, modal `[data-autofocus="true"]` support, `44px` touch target updates, and 120-test + `vitest-axe` + `sloplint` checks.
- **What I reviewed or changed**: Pruned the decorative `<Search />` adornment from the search input (`SearchFilters.tsx`), fixed 320px horizontal overflow risks (`min-w-0`, `break-all`), and confirmed `0 FAIL, 0 REFLEX, 0 WARN` in Hallmark `sloplint`.
- **What I learned**: Checking JSDOM `vitest-axe` across every modal and page alongside static `sloplint` catches missing accessible labels, focus-trap gaps, and redundant adornments early.

## Phase 16 — Playwright E2E & Screenshots

- **Phase**: Phase 16 — Skipped by user request
- **Date**: 2026-12-13
- **What AI generated**: None retained (uninstalled temporary `@playwright/test` dependency after user opted to capture and add screenshots manually).
- **What I reviewed or changed**: Kept `docs/screenshots/.gitkeep` intact for manual screenshot upload.
- **What I learned**: Pausing optional tooling promptly when the user wants manual control keeps `package.json` lean and avoids unused dependencies.

## Phase 17 — Production Configuration & Deployment Guide

- **Phase**: Phase 17 — Multi-origin CORS, `trust proxy`, `render.yaml`, `vercel.json`, and `docs/DEPLOYMENT.md`
- **Date**: 2026-12-13
- **What AI generated**: Delegated via `tdd-backend-engineer`: `parseCorsOrigins`, `trust proxy` configuration + tests in `backend/tests/unit/app.test.ts`, `render.yaml`, `frontend/vercel.json`, and `docs/DEPLOYMENT.md`.
- **What I reviewed or changed**: Updated `render.yaml` `buildCommand` to `npm ci --include=dev && npm run build` so `tsc` and `tsx` remain available when `NODE_ENV=production` is set, and verified all 222 backend tests stayed at 100.00% coverage.
- **What I learned**: Platforms that inject `NODE_ENV=production` during the build step skip `devDependencies` on `npm ci` unless `--include=dev` is passed explicitly.

## Phase 18 — README & Final Audit

- **Phase**: Phase 18 — Root `README.md`, regenerated `docs/TEST_REPORT.md`, and final verification audit
- **Date**: 2026-12-13
- **What AI generated**: Populated `README.md` with architecture Mermaid diagram, setup instructions, real backend/frontend test report summaries, real TDD commit hashes, API table, design decisions, and structured `My AI Usage` template; re-ran `npm run test:report` and full audit checks.
- **What I reviewed or changed**: Verified zero missing `Co-authored-by` trailers, zero tracked `.env`/secrets, untouched `prompts/` directory, and left `My AI Usage` correction/reflection subsections clearly marked for personal author review.
- **What I learned**: Running fresh `lint`, `build`, and `test:report` after the final code change ensures every number in `README.md` and `docs/TEST_REPORT.md` matches the exact repository state.

## Hallmark Hum UI/UX Redesign & Public Home Page

- **Phase**: Post-Phase UI/UX Redesign — Hallmark `Hum` design system + public `HomePage`
- **Date**: 2026-12-13
- **What AI generated**: Rewrote `docs/DESIGN_BRIEF.md` and `docs/DESIGN.md` to adopt Hallmark `Hum` tokens (`#F7F5EC` grained cream paper, `#FCFBF6` card stock, `#12161C` blue-black ink, `#F7D21A` pear CTA, `#0064BF` focus/link blue, `#FF5E63` coral danger, `Chillax` + `@fontsource/ibm-plex-sans`), updated `frontend/index.html`, `public/favicon.svg`, `tailwind.config.ts`, `src/index.css`, UI primitives, navigation/auth/booking/admin views, and added public `HomePage` (`/`) with an interactive printed-ticket preview bench while moving the protected events dashboard to `/events`.
- **What I reviewed or changed**: Chose public `HomePage` at `/` with protected `/events` dashboard, swapped `text-accent` links on cream surfaces to accessible royal blue (`text-accent-2`), aligned test assertions (`HomePage.test.tsx`, `ErrorPages.test.tsx`, `RouteGuards.test.tsx`, `Navbar.test.tsx`, `LoginPage.test.tsx`, `RegisterPage.test.tsx`, `MyBookingsPage.test.tsx`), uninstalled unused `@fontsource/antonio`, and verified `124/124` Vitest tests (`95.01%` coverage), ESLint, Vite build, and `sloplint` (`0 FAIL, 0 REFLEX, 0 WARN` across 59 files).
- **What I learned**: Switching primary accents from dark teal to bright pear (`#F7D21A`) requires separating filled primary buttons/links (`text-accent-ink` on `bg-accent`) from prose link ink (`text-accent-2` royal blue on `#FCFBF6` paper) to maintain WCAG AA contrast across light and dark modes.

## Public Events Catalogue, iOS Date Picker & 4-Column Grid Update

- **Phase**: Post-Phase UX Refinement — Public `GET /api/events` + `/search`, `react-day-picker` iOS calendar sheet, category cover artwork, and 4-column horizontal programme grid
- **Date**: 2026-12-13
- **What AI generated**: Updated backend `event.routes.ts` and integration tests so `GET /api/events` and `GET /api/events/search` serve public browse/filter requests while keeping mutating event routes and booking routes protected (`221/221` tests passing at `100%` coverage). Built `IosDatePicker.tsx` with `react-day-picker` + `date-fns`, added quick day-filter presets (`All days`, `Today`, `Tomorrow`, `This weekend`, `Next 7 days`), generated 5 category cover images in `frontend/src/assets/events/`, flattened `EventProgramme` into a 4-column horizontal grid of portrait perforated tickets, and wired live searchable events + filters directly into Band 3 of `HomePage`.
- **What I reviewed or changed**: Explicitly resolved the Rule H trade-off (`GET /api/events` public vs protected) before changing backend routes, fixed WCAG heading order (`h1 -> h2` on `DashboardPage` vs `h2 -> h3` on `HomePage`) caught by `vitest-axe`, tuned contrast tokens on `.rdp-selected .rdp-day_button`, and verified `128/128` frontend tests (`94.27%` coverage), ESLint, build, and `sloplint` (`0 FAIL, 0 REFLEX, 0 WARN`).
- **What I learned**: Disambiguating `aria-label` attributes (`Stage filters` vs `Category` `<select>`, unique calendar button labels) keeps rich quick-filter bars and popovers cleanly separated for assistive tech and Testing Library queries.

## Live Demo Event Seeder & Test DB Isolation

- **Phase**: Post-Deploy Fix — `seed:events` CLI seeder & separate `MONGODB_URI_TEST`
- **Date**: 2026-12-13
- **What AI generated**: Diagnosed why the deployed Render API returned `[]` for `GET /api/events` (integration test runs used the same Atlas database name `/` (`test`) as production `MONGODB_URI`, so `clearTestDatabase()` wiped live records), implemented TDD-tested `seedEvents` (`src/modules/events/eventSeeder.ts`), CLI runner `src/scripts/seed-events.ts`, `seed:events` npm script, and unit tests (`tests/unit/events/eventSeeder.test.ts`).
- **What I reviewed or changed**: Separated `MONGODB_URI_TEST` in local `backend/.env` to `/event_ticket_booking_test` while keeping live `MONGODB_URI` on `/`, seeded `admin@example.com` and 10 upcoming Indian events across all 5 categories (`concert`, `conference`, `sports`, `theatre`, `other`, including free, low-stock, and sold-out edge cases), verified idempotency (`10 created` then `0 created, 10 skipped`), confirmed `lint`, `build`, `test:report` (`30/30` suites, `224/224` tests, `100%` coverage), and verified live Render `/api/events` retained all 10 events after tests ran.
- **What I learned**: Pointing `MONGODB_URI` and `MONGODB_URI_TEST` at the same MongoDB Atlas cluster requires distinct database names in the connection URI path; otherwise integration suite cleanup empties live production collections.

## Ticket Preview Modal (QR Code + iOS Wallet Sheet) & Glassmorphic Navbar

- **Phase**: Post-Phase UX Feature — My Bookings Digital Ticket Pass Modal, Entry QR Code, iOS Wallet Sheet & Frosted Navbar
- **Date**: 2026-12-13
- **What AI generated**: Built TDD-tested QR/pass utilities (`src/utils/ticketPass.ts`), `TicketQrCode.tsx` (deterministic synchronous SVG QR on high-contrast quiet-zone plate), `IosWalletSheet.tsx` (authentic iOS Apple Wallet preview sheet + persistent browser Wallet state + offline SVG pass download), and `TicketPreviewModal.tsx` wired into `BookingTicket.tsx` and `MyBookingsPage.tsx`. Updated `Navbar.tsx` and `index.css` to a more translucent frosted glassmorphism header and pill track across light and dark modes.
- **What I reviewed or changed**: Lifted all Wallet/QR color values into CSS tokens inside `:root`, removed nested card containment in `IosWalletSheet.tsx` and trimmed button text wrapping in `TicketPreviewModal.tsx` so Hallmark `sloplint` reports `0 FAIL, 0 REFLEX, 0 WARN` across 64 files; verified `29/29` frontend test files (`140/140` tests passing, `94.73%` statements/lines coverage), `vitest-axe`, ESLint, and Vite production build cleanly.
- **What I learned**: Keeping Apple Wallet pass colors and QR quiet-zone surface tokens isolated from theme ink variables preserves >10:1 optical contrast across both light and dark modes, while synchronous `QRCode.create` vector paths keep DOM size small and React Testing Library rendering deterministic.

## Admin Event Cover Image Upload (MongoDB Persistence + Form UI)

- **Phase**: Post-Phase Admin Feature — Binary Cover Upload Endpoint (`POST /api/events/upload-image`, `GET /api/events/images/:id`) & Admin `EventFormModal` Upload UI
- **Date**: 2026-12-13
- **What AI generated**: Built TDD-tested `EventImageModel`, `MongoEventImageRepository`, `EventImageService` (magic-byte inspection for PNG/JPEG/WebP up to 2 MB), `EventImageController`, `multer` middleware + `MulterError` error-handler mapping, optional/nullable `imageUrl` validation and persistence across `Event` schema/repository/service, Axios `FormData` upload handling + `resolveApiOrigin` URL resolution, and `EventFormModal` preview/upload/remove controls with `EventTicket` cover rendering.
- **What I reviewed or changed**: Chose MongoDB `eventimages` collection storage with `Cross-Origin-Resource-Policy: cross-origin` instead of ephemeral Render local disk files and kept global JSON `10kb` limit untouched, discovered and fixed Axios's `FormData` `Content-Type` header stripping/serialization behavior via `client.test.ts` + Axios source inspection, verified `32/32` backend suites (`234/234` tests, `100%` statements/lines/functions, `99.64%` branches), `30/30` frontend files (`147/147` tests, `94.77%` coverage), `eslint`, `tsc`/`vite build`, and Hallmark `sloplint` (`0 FAIL, 0 WARN`).
- **What I learned**: Hosting frontend and backend across separate origins (`vercel.app` and `onrender.com`) requires setting `Cross-Origin-Resource-Policy: cross-origin` explicitly on binary `<img>` image routes when `helmet()` is enabled globally, and Axios default `'application/json'` headers must be switched cleanly for `FormData` uploads.
