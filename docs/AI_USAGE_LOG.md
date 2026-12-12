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
