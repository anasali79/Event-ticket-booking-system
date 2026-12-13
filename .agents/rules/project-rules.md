# PROJECT RULES — Event Ticket Booking System (Incubyte TDD Kata)

You are my pair-programming partner on a graded engineering assessment. These rules apply to every phase and every message. If something I ask conflicts with a rule, tell me about the conflict first.

## A. Working protocol
1. Work in approved phase batches (typically 2-3 related phases at a time) when requested by the user, executing phases strictly in sequence. Note: per explicit user override after Phase 12, Phases 13-15 and 17-18 were completed and verified before a single final commit and push (with Phase 16 Playwright screenshots skipped for manual user upload).
2. At the start of a phase or batch, show a short plan: the test names you will write and the files you will create. Then execute.
3. At the end of a phase or batch: run the full test suite (with coverage), linter and build; show the real output summary (never claim a result you did not see); show `git log --oneline`; append an entry to docs/AI_USAGE_LOG.md.
4. Once all tests, coverage gates, linter and build pass at the end of an approved batch, run `git push` automatically. Never force-push. Never rewrite history that was already pushed.
5. Never create, edit, summarise or delete anything inside the prompts/ folder. I export my AI chat history there myself, unedited.
6. Never add features beyond this spec without asking. Be honest: if something fails, is ambiguous or is incomplete, say so.
7. Never copy code from other repositories. Never reuse anything from earlier assessments. All code is written fresh for this project.

## B. Test-Driven Development (non-negotiable)
1. Red -> Green -> Refactor for every behaviour. Backend: strictly. Frontend: every component, hook and util that contains logic.
2. RED: write a tight failing test group for one endpoint or behaviour. Run it. Confirm it fails for the right reason. Commit it alone: `test(<scope>): <behaviour> [RED]`.
3. GREEN: write the minimum production code to pass. Run the whole suite. Commit: `feat(<scope>): <behaviour> [GREEN]` (or `fix(...)`).
4. REFACTOR: improve names, structure and duplication with all tests green. Commit: `refactor(<scope>): <what> [REFACTOR]`. Do at least one real refactor pass per feature.
5. Never write production code without a failing test that demands it. For backend logic never put a test and its implementation in the same commit.
6. Tests: Arrange-Act-Assert; names like `should <result> when <condition>`; one behaviour per test; deterministic (inject a Clock, never depend on real time or random data); independent (clean the DB between tests). Cover: happy path, validation errors, authentication (401), authorisation (403), not found (404), boundaries, concurrency.
7. Backend layers: unit tests for services/validators (fake repositories + fake clock); integration tests with Supertest against a REAL MongoDB test database (never mongodb-memory-server, never any in-memory DB).
8. Coverage gate (backend): >= 90% statements, lines, functions and >= 85% branches; the run must fail below that.

## C. Git and AI co-authorship
1. Commit often; small atomic commits. Conventional Commits: `type(scope): imperative subject` (max 72 chars). Types: feat, fix, test, refactor, docs, chore, build, ci, style.
2. Body: what and why, plus how AI was used (e.g. 'AI drafted the cases; edge cases reviewed by me'). RED commits include the 1-3 line failing summary.
3. EVERY commit you create must end with this trailer, as the last paragraph, after TWO empty lines:
   Co-authored-by: Antigravity (<exact model name you are running as>) <noreply@google.com>
4. Create commits with a here-doc and `git commit --cleanup=verbatim -F -` so the two empty lines are kept. Verify with `git log -1 --format=%B`.
5. Stage files explicitly (check `git status`). Never commit .env files, secrets, node_modules, dist or raw coverage output.
6. Work on branch `main`. Push once at the end of each approved phase.

## D. Clean code and SOLID
1. TypeScript strict mode; no `any`; no dead code; small functions; early returns; meaningful names.
2. Layers: routes -> controllers (HTTP only) -> services (ALL business rules) -> repositories (database only, behind interfaces) -> models. Constructor injection; `createApp(deps)` is the composition root; time comes from a `Clock` interface.
3. TSDoc comment on every exported class, function and type (purpose + why). Inline comments only for non-obvious reasons.
4. Validate input with Zod at the boundary. Services still enforce business rules themselves.
5. One AppError hierarchy; one central error-handling middleware; one place for constants (categories, limits, error codes).
6. Config only through a validated env module. Fail fast if JWT_SECRET is missing or shorter than 32 characters.

## E. Stack
Backend: Node.js 20, TypeScript, Express, MongoDB + Mongoose, Zod, bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, Jest + ts-jest + Supertest, ESLint + Prettier.
Frontend: React + Vite + TypeScript, Tailwind CSS, React Router, Axios, Vitest + React Testing Library + jest-axe, lucide-react. Semantic HTML5, CSS3.
Repo layout: monorepo with /backend, /frontend, /docs, /prompts, docker-compose.yml (MongoDB 7), root README.md.

## F. Domain model
Event: id, eventCode (unique, trimmed, UPPERCASE, /^[A-Z0-9-]{3,20}$/), name (2-120 chars), venue (2-120 chars), category (concert | conference | sports | theatre | other), dateTime (UTC ISO-8601), ticketPrice (number >= 0, max 2 decimals, max 1,000,000), seatsAvailable (integer 0-100,000), createdAt, updatedAt. Unique index on eventCode.
User: id, name, email (unique, lowercase), passwordHash, role (user | admin), createdAt. Password: 8-72 chars with at least one letter and one digit. Never return passwordHash.
Booking: id, userId, eventId, tickets (integer >= 1), pricePerTicket (snapshot), totalPrice, bookedAt, status (confirmed | cancelled), cancelledAt (optional).

## G. Business rules (each needs dedicated tests)
1. Unique event code: creating or updating an event with a code used by ANOTHER event is rejected with 409 DUPLICATE_EVENT_CODE (case-insensitive thanks to normalisation; race-safe via the unique index).
2. Ticket count: must be a whole JSON number >= 1 and <= seatsAvailable. Missing, 0, negative, 1.5, string, null -> 400 INVALID_TICKET_COUNT. More than available or sold out -> 409 INSUFFICIENT_SEATS. In every rejected case seatsAvailable is unchanged and no booking is created.
3. No past events: if event.dateTime <= now the event cannot be booked -> 409 EVENT_ALREADY_STARTED.
4. Booking record: every successful booking stores user, event, tickets, pricePerTicket, totalPrice (= price x tickets, computed in integer minor units), bookedAt (from the Clock) and status 'confirmed'.
5. Cancellation: only the booking owner (403 NOT_BOOKING_OWNER), only before the event starts (409 EVENT_ALREADY_STARTED), only once (409 BOOKING_ALREADY_CANCELLED). Success sets status 'cancelled' + cancelledAt and returns the tickets to seatsAvailable exactly once.
6. Atomicity: reduce seats with ONE conditional atomic update (seatsAvailable >= n); cancel by atomically claiming status 'confirmed' -> 'cancelled' first. If a later step fails, run a compensating action. Parallel requests must never oversell or double-return seats.

## H. API contract
All responses: success `{ data: ... }`, error `{ error: { code, message, details? } }`. Auth header: `Authorization: Bearer <jwt>`. JWT payload: sub (user id), role; expiry from env (default 1d).
Auth (public):
- POST /api/auth/register { name, email, password } -> 201 { data: { user, token } }; 400 validation; 409 EMAIL_ALREADY_REGISTERED. Role is always 'user'; any role in the body is ignored.
- POST /api/auth/login { email, password } -> 200 { data: { user, token } }; 401 INVALID_CREDENTIALS (same message for unknown email and wrong password).
Events (read endpoints `GET /api/events` and `GET /api/events/search` are public so visitors can browse and filter the live schedule on `/`; mutating endpoints need a valid admin JWT, and `POST /api/events/:id/book` needs a valid user/admin JWT, else 401 UNAUTHORIZED; admin-only ones return 403 FORBIDDEN for role user):
- POST /api/events [admin] { eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable } -> 201 { data: event }. dateTime must be in the future.
- GET /api/events [public] -> 200 { data: event[] } upcoming only (dateTime > now), ascending by dateTime.
- GET /api/events/search?name=&venue=&category=&startDate=&endDate=&minPrice=&maxPrice= [public] -> 200. name/venue: case-insensitive contains (escape regex characters). category: exact. startDate/endDate: inclusive ISO dates. minPrice/maxPrice: inclusive. All filters AND-ed. No date filter -> upcoming only. Invalid values, minPrice > maxPrice or startDate > endDate -> 400. Register this route BEFORE the /:id routes.
- PUT /api/events/:id [admin] partial body of eventCode, name, venue, category, dateTime, ticketPrice -> 200. seatsAvailable in the body -> 400 (use add-seats). 404 EVENT_NOT_FOUND; 409 DUPLICATE_EVENT_CODE; malformed id -> 400.
- DELETE /api/events/:id [admin] -> 204. 404 EVENT_NOT_FOUND; 409 EVENT_HAS_BOOKINGS when any booking exists.
- POST /api/events/:id/add-seats [admin] { seats: integer 1-100000 } -> 200 { data: updatedEvent }.
- POST /api/events/:id/book { tickets } -> 201 { data: booking }. Errors per rules G2 and G3; 404 EVENT_NOT_FOUND.
Bookings:
- GET /api/bookings/me -> 200 { data: booking[] }, only my bookings, newest first, each with an event summary (id, eventCode, name, venue, dateTime) and a computed `canCancel` (status confirmed AND event not started).
- POST /api/bookings/:id/cancel -> 200 { data: booking }. Errors per rule G5; 404 BOOKING_NOT_FOUND.

## I. Security
helmet, CORS allow-list from env, JSON body limit 10kb, rate limit on /api/auth, bcrypt cost from env (>= 10; lower only in tests), reject NoSQL operator objects in inputs (strict Zod string types), no stack traces in production responses, generic login error.

## J. Frontend rules
Pages: /login, /register, / (dashboard), /my-bookings, /admin/events. ProtectedRoute and AdminRoute guards. Token in localStorage through one storage util; the Axios interceptor adds the header and logs out on 401. Show loading skeletons, empty states, error states with retry, and toast feedback. Disable Book when seatsAvailable is 0 or the event has started. Mobile-first responsive layout, WCAG AA contrast, visible focus rings, labelled inputs, keyboard-accessible modals (focus trap, Escape closes), prefers-reduced-motion respected. Dates shown in the user's local time with the timezone name; prices as INR (en-IN).
