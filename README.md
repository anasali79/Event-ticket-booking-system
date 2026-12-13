# Event Ticket Booking System (Box Office)

A full-stack **Event Ticket Booking System** built with strict **Test-Driven Development (TDD)**, clean layered architecture, atomic MongoDB concurrency controls, and an accessible printed-ticket React interface.

## Project Overview

Box Office enables customers to browse upcoming live events in India, filter by name, venue, category, date range, and INR price range, book tickets atomically without overselling, and manage or cancel bookings before an event begins. Administrators manage event inventory, update event details safely, and top up seat capacity via a dedicated admin console.

## Features

### Customer Features
- **Authentication**: Register (`role: 'user'` enforced server-side) and sign in with JWT Bearer authentication and rate-limited `/api/auth` endpoints.
- **Upcoming Programme & Search**: View upcoming events sorted chronologically in a 4-column horizontal grid with stage cover artwork, filter via quick stage/day presets (`All days`, `Today`, `Tomorrow`, `This weekend`, `Next 7 days`), interactive iOS calendar date selection (`react-day-picker` + `date-fns`), and debounced URL-synced filters (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) directly on Home (`/`) and `/events`.
- **Atomic Ticket Booking**: Book whole-number ticket counts (`>= 1` and `<= seatsAvailable`) with exact minor-unit (paise) INR totals, booking-time price snapshots, disabled states (`Sold out`, `Event started`), and instant seat updates.
- **My Bookings & Cancellation**: View personal bookings newest-first with filter chips (`All`, `Confirmed`, `Cancelled`), `Void` state on cancelled tickets, and one-time owner-only cancellation before event start returning seats atomically.

### Admin Features
- **Event Management**: Create events (unique uppercase `eventCode`, future `dateTime`, INR `ticketPrice`, `seatsAvailable`), edit partial details (blocking direct `seatsAvailable` edits and checking duplicate codes), and delete events (blocked with `409 EVENT_HAS_BOOKINGS` if bookings exist).
- **Seat Top-Up**: Increase capacity atomically (`POST /api/events/:id/add-seats`) up to the `100,000` ceiling.
- **Seeded Admin Bootstrap**: Idempotent `npm run seed:admin` CLI validated against registration password complexity rules.

### UI & Accessibility Highlights
- Hallmark **Hum** printed-ticket visual system (`#F7F5EC` grained cream paper, `#FCFBF6` card stock, `#F0EDE0` stub wash, `#F7D21A` pear primary CTA, `#0064BF` royal blue links/focus rings, `Chillax` 500/600 display/body type + `@fontsource/ibm-plex-sans` with `tabular-nums` for INR currency).
- Public landing page (`/`) featuring a tilted interactive category/seat stepper card, 60fps scroll-driven 4-moment workflow showcase, full 4-column filterable live events programme with category cover artwork and iOS date picker, dark dotted blueprint paper band, and smooth scroll-elevated sticky navbar.
- Light and dark themes (`prefers-color-scheme` + persistent toggle), responsive layout (`320px`–`1440px`), keyboard focus-trapped modals, `prefers-reduced-motion` support, and `vitest-axe` accessibility coverage across pages and dialogs.

## Tech Stack

- **Backend**: Node.js 20+ LTS, TypeScript (strict), Express 4, MongoDB + Mongoose 8, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `morgan`, Jest + `ts-jest` + Supertest, ESLint + Prettier.
- **Frontend**: React 19, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router 7, Axios, `lucide-react`, `react-day-picker` + `date-fns`, `Chillax` (Fontshare) + `@fontsource/ibm-plex-sans`, Vitest + React Testing Library + `vitest-axe`, ESLint + Prettier.
- **Database**: MongoDB 7 (local via Docker Compose or MongoDB Atlas).

## Architecture

The backend follows strict dependency inversion (`routes -> controllers -> services -> repositories -> models`), with `createApp(deps)` as the composition root and an injected `Clock` interface for deterministic time logic in services, JWT signing, and boundary tests.

```mermaid
flowchart LR
  Client["React SPA (Vite + Tailwind)"] -->|"Axios + Bearer JWT"| Routes["Express Routes + Zod Validation + Auth/RBAC"]
  Routes --> Controllers["Controllers (HTTP Only)"]
  Controllers --> Services["Services (Business Rules + Clock + Minor-Unit Money)"]
  Services --> Repos["Repository Interfaces"]
  Repos --> Mongo["MongoRepositories (Atomic Conditional Updates)"]
  Mongo --> DB[("MongoDB")]
```

### Repository Layout

```text
event-ticket-booking/
├── .agents/rules/          # Project rules for AI-assisted TDD workflow
├── backend/
│   ├── scripts/            # Automated Jest -> docs/TEST_REPORT.md generator
│   ├── src/
│   │   ├── common/         # Clock, AppError hierarchy, constants, money, validation
│   │   ├── config/         # Validated env loader and MongoDB connection
│   │   ├── middleware/     # authenticate, authorize, validate, errorHandler
│   │   ├── modules/        # auth, users, events, bookings (model, repo, service, controller, routes)
│   │   ├── scripts/        # seed-admin CLI
│   │   ├── app.ts          # createApp(deps) composition root
│   │   └── server.ts       # Runtime entrypoint
│   └── tests/              # helpers/ (Fake repos, DB reset), unit/, integration/
├── frontend/
│   ├── public/             # SVG ticket favicon
│   └── src/
│       ├── api/            # Axios client + interceptors, auth/events/bookings wrappers
│       ├── components/     # ui/, layout/, events/, bookings/, admin/
│       ├── context/        # AuthContext, ThemeContext
│       ├── hooks/          # useAuth, useEvents, useMyBookings, useAdminEvents, useTheme, useToast, useDocumentTitle
│       ├── pages/          # HomePage, LoginPage, RegisterPage, DashboardPage, MyBookingsPage, AdminEventsPage
│       ├── routes/         # ProtectedRoute, AdminRoute
│       └── utils/          # currency, datetime, storage, eventFilters, bookingValidation
├── docs/                   # API.md, DEPLOYMENT.md, DESIGN.md, DESIGN_BRIEF.md, TEST_REPORT.md, AI_USAGE_LOG.md, screenshots/
├── prompts/                # Unedited AI chat history exports
├── docker-compose.yml      # Local MongoDB 7 service
├── render.yaml             # Render backend deployment blueprint
└── README.md
```

## Setup

### Prerequisites
- Node.js 20+ LTS (`v24` verified) and npm
- MongoDB 7 via Docker Compose **or** a MongoDB Atlas cluster URI

### 1. Clone & Start MongoDB
```bash
git clone https://github.com/anasali79/Event-ticket-booking-system.git
cd Event-ticket-booking-system

# Optional: start local MongoDB 7 on port 27017
docker compose up -d mongo
```

### 2. Environment Variables

**Backend (`backend/.env` from `backend/.env.example`)**

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | HTTP server port (default `5000`) | `5000` |
| `NODE_ENV` | `development`, `test`, or `production` | `development` |
| `MONGODB_URI` | Runtime MongoDB connection string | `mongodb://localhost:27017/event_ticket_booking` |
| `MONGODB_URI_TEST` | Dedicated test MongoDB URI (cleared between integration tests) | `mongodb://localhost:27017/event_ticket_booking_test` |
| `JWT_SECRET` | HS256 signing secret (min 32 characters; fail-fast if shorter) | `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Token lifetime (`s`, `m`, `h`, `d`) | `1d` |
| `BCRYPT_ROUNDS` | bcrypt salt cost (`>= 10` in prod) | `10` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated | `http://localhost:5173` |
| `ADMIN_NAME` | Initial admin display name (`seed:admin`) | `Site Admin` |
| `ADMIN_EMAIL` | Initial admin login email (`seed:admin`) | `admin@example.com` |
| `ADMIN_PASSWORD` | Admin password (8–72 chars, letter + digit) | `AdminPassword123` |

**Frontend (`frontend/.env` from `frontend/.env.example`)**

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Backend REST API base URL | `http://localhost:5000/api` |

### 3. Backend Installation & Run
```bash
cd backend
cp .env.example .env    # Edit MONGODB_URI, MONGODB_URI_TEST, JWT_SECRET, ADMIN_*
npm install
npm run seed:admin      # Idempotent admin account seed (default: admin@example.com / AdminPassword123)
npm run seed:events     # Idempotent curated Indian demo events seed
npm run dev             # Starts API server on http://localhost:5000
```

### 4. Frontend Installation & Run
```bash
cd frontend
cp .env.example .env    # Ensure VITE_API_URL=http://localhost:5000/api
npm install
npm run dev             # Starts Vite dev server on http://localhost:5173
```

- **Ports**: Backend `http://localhost:5000` (`/api/health`), Frontend `http://localhost:5173`, MongoDB `27017`.

## Running Tests

### Backend (Unit + Real MongoDB Integration + Coverage Gate)
Requires a reachable real MongoDB instance configured in `backend/.env` (`MONGODB_URI_TEST`; no in-memory database is used).
```bash
cd backend
npm test                # Run all unit and integration suites
npm run test:cov        # Enforce >= 90% stmts/lines/funcs & >= 85% branches
npm run test:report     # Run tests with coverage and regenerate docs/TEST_REPORT.md
npm run lint            # ESLint check
npm run build           # TypeScript strict build (dist/)
```

### Frontend (Vitest + React Testing Library + `vitest-axe`)
```bash
cd frontend
npm test                # Run Vitest unit, component, page, and axe suites
npm run test:cov        # Generate V8 coverage report
npm run lint            # ESLint check
npm run build           # Type-check and Vite production bundle
```

## Test Report

Generated directly from Jest JSON/coverage output in [docs/TEST_REPORT.md](docs/TEST_REPORT.md) and Vitest V8 coverage:

### Backend (`32/32` Suites, `234/234` Tests — `PASS`)
- **23 unit suites** (`FakeUserRepository`, `FakeEventRepository`, `FakeEventImageRepository`, `FakeBookingRepository`, `FixedClock`) + **9 real MongoDB integration suites** (Supertest against `MONGODB_URI_TEST`).

| Metric | Backend Coverage | Gate Threshold |
| --- | --- | --- |
| Statements | `100.00%` (771/771) | `>= 90%` |
| Branches | `99.64%` (281/282) | `>= 85%` |
| Functions | `100.00%` (163/163) | `>= 90%` |
| Lines | `100.00%` (766/766) | `>= 90%` |

### Frontend (`30/30` Test Files, `147/147` Tests — `PASS`)
- Includes `vitest-axe` accessibility audits across `HomePage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `MyBookingsPage`, `AdminEventsPage`, `EventFormModal` (cover upload), `TicketPreviewModal`/`IosWalletSheet`, `SearchFilters`/`IosDatePicker`, `Navbar`, and error pages.
- **V8 Coverage**: `94.77%` Statements | `90.66%` Branches | `90.55%` Functions | `94.77%` Lines.
- **Hallmark `sloplint`**: `0 FAIL, 0 REFLEX, 0 WARN` across 64 source files.

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the full suite-by-suite breakdown.

## TDD Evidence

The full backend (Phases 1–8) and frontend core through booking flows (Phases 9–12) were built in visible **Red -> Green -> Refactor** commits. Inspect the history locally with:

```bash
git log --oneline
```

Representative commit triplets from this repository:
- **Booking Core (`POST /api/events/:id/book`)**:
  - `7dd387f` `test(bookings): define unit tests for money, validators, and BookingService.book [RED]`
  - `a0f3173` `feat(bookings): implement money helper, Booking model/repo/validators, and BookingService.book [GREEN]`
  - `1da025f` `refactor(bookings): extract unwrapReservedEvent and lock FakeEventRepository ReserveSeatsResult [REFACTOR]`
- **Cancellation & My Bookings**:
  - `7fb9652` `test(bookings): define unit tests for listMyBookings and cancelBooking [RED]`
  - `1009f47` `feat(bookings): implement listMyBookings and cancelBooking with atomic claim and compensation [GREEN]`
  - `46902f5` `refactor(bookings): extract cancelBooking guard and compensation helpers [REFACTOR]`
- **Events CRUD & Booking Delete Guard**:
  - `baa3e39` `test(events): define unit tests for ObjectId, validators, and EventService [RED]`
  - `e4373db` `feat(events): implement Event model, repository, validators, and service [GREEN]`
  - `f0144ff` `refactor(events): extract shared duplicate-key helper and clean service checks [REFACTOR]`

## Screenshots

*(Screenshots in `docs/screenshots/` will be added manually by the author after reviewing the running app locally/live.)*

## API Summary

All responses return `{ data: ... }` on success (or `204` on delete) and `{ error: { code, message, details? } }` on failure. Full schemas, error codes, and `curl` examples live in [docs/API.md](docs/API.md).

| Method & Path | Auth / Role | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health check (`{ data: { status: "ok" } }`) |
| `POST /api/auth/register` | Public | Register customer (`role: "user"` forced) |
| `POST /api/auth/login` | Public | Authenticate and return user + JWT |
| `POST /api/events/upload-image` | JWT + `admin` | Upload PNG/JPEG/WebP event cover (`<= 2 MB`) to MongoDB |
| `GET /api/events/images/:id` | Public | Stream stored event cover image with cross-origin headers |
| `POST /api/events` | JWT + `admin` | Create upcoming event (unique `eventCode`, optional `imageUrl`) |
| `GET /api/events` | Public | List upcoming events ascending by `dateTime` |
| `GET /api/events/search` | Public | Filter by `name`, `venue`, `category`, dates, prices |
| `PUT /api/events/:id` | JWT + `admin` | Partial update (`seatsAvailable` rejected) |
| `DELETE /api/events/:id` | JWT + `admin` | Delete event (blocked with `409` if bookings exist) |
| `POST /api/events/:id/add-seats` | JWT + `admin` | Atomically increment `seatsAvailable` (cap `100,000`) |
| `POST /api/events/:id/book` | JWT | Atomically book tickets with price snapshot |
| `GET /api/bookings/me` | JWT | List caller's bookings newest-first with `canCancel` |
| `POST /api/bookings/:id/cancel` | JWT (Owner) | Cancel confirmed booking before start and restore seats |

## Business Rules and Design Decisions

1. **Admin Provisioning**: Public registration always assigns `role: 'user'` (ignoring any `role` in the request body). Admins are provisioned solely via `npm run seed:admin` from environment variables.
2. **Public Event Reads, Protected Writes & Bookings**: `GET /api/events` and `GET /api/events/search` are publicly readable so guests can inspect and filter upcoming live events on Home (`/`); `POST /api/events/:id/book` and `/api/bookings/*` require a valid Bearer JWT, and event mutation endpoints require `role: 'admin'`.
3. **Upcoming Default Listing**: `GET /api/events` returns only events with `dateTime > now`, sorted ascending, including sold-out events (`seatsAvailable === 0`).
4. **Search Semantics**: When `startDate` and `endDate` are omitted, `GET /api/events/search` restricts results to upcoming events (`dateTime > now`). Supplying a date filter allows searching past events within that range. Regex metacharacters in `name`/`venue` are escaped literally, object-style query injection is rejected (`400`), and all filters combine with `AND`.
5. **Normalized Event Codes**: `eventCode` is trimmed, uppercased (`^[A-Z0-9-]{3,20}$`), and enforced via a MongoDB unique index (`409 DUPLICATE_EVENT_CODE`).
6. **Date Validation Rules**: Creation requires future `dateTime`; `PUT` validates future `dateTime` only when the timestamp actually changes.
7. **Seat Updates Separation**: `PUT /api/events/:id` rejects `seatsAvailable` (`400`) so inventory adjustments go solely through atomic `POST /api/events/:id/add-seats` (`<= 100,000`).
8. **Race-Safe Booking & Cancellation**: Ticket booking uses a single conditional atomic update (`seatsAvailable >= n && dateTime > now`) plus compensating seat restoration if booking persistence fails. Cancellation claims `status: 'confirmed' -> 'cancelled'` atomically before restoring seats (reverting if seat restoration fails), guaranteeing zero overselling and zero double refunds on standalone MongoDB without multi-document transactions.
9. **Exact Minor-Unit Pricing & Snapshots**: `totalPrice` is computed in integer paise (`Math.round(pricePerTicket * 100) * tickets / 100`) and each booking snapshots `pricePerTicket` at purchase time so subsequent admin price changes never mutate past bookings.
10. **Booking History Integrity**: `DELETE /api/events/:id` returns `409 EVENT_HAS_BOOKINGS` whenever any booking exists for that event.
11. **Cancellation Boundaries**: Only the booking owner (`403 NOT_BOOKING_OWNER`, even for admins), strictly before event start (`409 EVENT_ALREADY_STARTED` at `dateTime <= now`), and once only (`409 BOOKING_ALREADY_CANCELLED`).
12. **Standardized Response Envelope**: `{ data }` on success, `{ error: { code, message, details? } }` on error, with production `500` stack redaction and `10kb` JSON body limits (`413 PAYLOAD_TOO_LARGE`).
13. **Localization & Formatting**: API and MongoDB persist UTC ISO-8601 timestamps; the frontend displays user-local times with timezone abbreviations and formats currency in INR (`en-IN`, `₹` / `Free`).
14. **Real Database Testing**: Service unit tests use fake repositories and `FixedClock`; all 8 integration suites run against a real MongoDB instance (`MONGODB_URI_TEST`) — never `mongodb-memory-server`.

## Deployment

Full production setup for MongoDB Atlas, Render, Vercel, and Cloudflare is documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Backend & Database
- Provision a free MongoDB Atlas M0 cluster and deploy `backend/` to Render using [render.yaml](render.yaml) (`Root Directory`: `backend`, `Build Command`: `npm ci --include=dev && npm run build`, `Start Command`: `npm start`, `Health Check Path`: `/api/health`).
- Run `npm run seed:admin` and `npm run seed:events` once against your production `MONGODB_URI` to create the initial admin user and populate upcoming demo events (keep `MONGODB_URI_TEST` on a separate test database name so integration test runs never clear live data).

### Frontend on Vercel
1. In the [Vercel Dashboard](https://vercel.com/new), import this GitHub repository and set **Root Directory** to `frontend`.
2. Keep **Framework Preset** as `Vite`, **Install Command** `npm ci`, **Build Command** `npm run build` (`tsc --noEmit && vite build`), and **Output Directory** `dist`.
3. Under **Project Settings → Environment Variables**, add `VITE_API_URL` = `https://<your-render-app>.onrender.com/api` (include `/api`, omit any trailing slash) and deploy (or redeploy if added later, since Vite embeds `VITE_*` variables at build time).
4. Client-side deep-link routing (`/events`, `/my-bookings`, `/admin/events`, `/login`, `/register`) is configured via [frontend/vercel.json](frontend/vercel.json).
5. On Render, set `CORS_ORIGIN` to your deployed origin `https://<your-vercel-app>.vercel.app`.

### Frontend on Cloudflare

#### Option A: Cloudflare Pages (Recommended for Static SPA)
1. In the [Cloudflare Dashboard](https://dash.cloudflare.com/), go to **Workers & Pages → Create → Pages** (or **Looking to deploy Pages? Get started**) → **Connect to Git**, and select your repository.
2. Under **Builds & deployments** configure:
   - **Root directory** (build base directory): `frontend`
   - **Framework preset**: `React (Vite)` (or `None`)
   - **Build command**: `npm run build` (Cloudflare Pages installs dependencies automatically from `frontend/package-lock.json`)
   - **Build output directory**: `dist`
3. Under **Settings → Variables and Secrets** (for both **Production** and **Preview**), add:
   - `VITE_API_URL` = `https://<your-render-app>.onrender.com/api` (include `/api`, omit any trailing slash; trigger a new deployment if added after the first build)
   - `NODE_VERSION` = `20` (ensures Node 20+ LTS for Vite 6, React 19, and React Router 7)
4. **SPA Deep-Link Routing**: Because `frontend/public/` has no `404.html`, Cloudflare Pages automatically serves `/index.html` (`200 OK`) for unknown routes such as `/events`, `/my-bookings`, `/admin/events`, `/login`, and `/register`. *(Optional: add `frontend/public/_redirects` containing `/* /index.html 200` for explicit redirect control.)*
5. On Render, update `CORS_ORIGIN` to include `https://<your-project>.pages.dev` (comma-separated if hosting on multiple origins, e.g. `https://<your-vercel-app>.vercel.app,https://<your-project>.pages.dev`).

#### Option B: Cloudflare Workers (Static Assets / Wrangler)
1. If deploying via **Workers & Pages → Create → Workers → Import a repository** or Wrangler CLI from `frontend/`:
   - Set **Root directory** to `frontend`, **Build command** to `npm run build`, and **Deploy command** to `npx wrangler deploy` (with `VITE_API_URL` set in build variables).
2. Add `frontend/wrangler.jsonc` so Worker asset serving falls back to `index.html` for React Router deep links instead of returning `404`:
   ```jsonc
   {
     "name": "box-office-frontend",
     "compatibility_date": "2026-12-13",
     "assets": {
       "directory": "./dist",
       "not_found_handling": "single-page-application"
     }
   }
   ```
3. On Render, update `CORS_ORIGIN` to include your deployed Worker origin `https://<worker-name>.<subdomain>.workers.dev`.

## Live Demo

- **Frontend URL**: https://event-ticket-booking-system-psi.vercel.app
- **Backend API URL**: https://event-ticket-booking-system-tg8f.onrender.com/api (health: `/api/health`)
- **Demo Admin Credentials (`npm run seed:admin`)**:
  - **Email**: `admin@example.com`
  - **Password**: `AdminPassword123`
  - **Role**: `admin` (access to `/admin/events`, event creation/editing/seat top-ups, and ticket booking)
- **Standard User Account**: Register any email & password cleanly via [`/register`](https://event-ticket-booking-system-psi.vercel.app/register) (public signup always creates `role: 'user'`).
- **Deployment Guide**: See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [render.yaml](render.yaml) / [frontend/vercel.json](frontend/vercel.json).
- *Note*: On Render's free tier, the first request after 15 minutes of inactivity may experience a ~30–60 second cold start.

## My AI Usage

### Tools Used
- **Antigravity IDE** (Gemini 4 Hydrogen — High / XHigh) for phase-by-phase pair programming, test drafting, implementation, refactoring, and automated verification.
- **Claude** for initial project breakdown, requirement analysis, and phase prompt structuring (`prompts/`).
- **Hallmark** (`nutlope/hallmark` skill) alongside the custom [docs/DESIGN_BRIEF.md](docs/DESIGN_BRIEF.md) for frontend visual tokens, layout wireframes, and automated `sloplint` checks.

### How I Used Them (Phase by Phase, from [docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md))
- **Phase 0**: Bootstrapped monorepo folders, `.gitignore`, `.editorconfig`, `docker-compose.yml`, `.agents/rules/project-rules.md`, and `docs/AI_USAGE_LOG.md`.
- **Phases 1–2**: Built Express + TypeScript + Zod env validation, `AppError` hierarchy, `Clock` abstraction, MongoDB connection helpers, JWT/bcrypt auth, RBAC middleware, and idempotent `seed:admin` script in strict Red-Green-Refactor cycles.
- **Phases 3–5**: Implemented Events CRUD, literal-escaped `GET /api/events/search`, and atomic `$inc` seat top-up with real MongoDB unique-index and concurrency tests.
- **Phases 6–8**: Implemented atomic ticket booking (`INVALID_TICKET_COUNT`, minor-unit pricing, price snapshot, compensation), owner-only cancellation + `GET /api/bookings/me`, `EVENT_HAS_BOOKINGS` delete guard, security integration tests, `docs/API.md`, and automated `docs/TEST_REPORT.md` generation (100% coverage across 222 tests).
- **Phases 9A, 9–15 & Hum Redesign**: Created [docs/DESIGN.md](docs/DESIGN.md), Vite/React/Tailwind foundation, Axios interceptors, `AuthContext`, public `HomePage` (`/`), `LoginPage`, `RegisterPage`, `/events` `DashboardPage` with debounced URL-synced filters, `BookTicketsModal`, `MyBookingsPage`, `AdminEventsPage`, Hallmark `Hum` redesign tokens/surfaces, dark mode, `useDocumentTitle`, favicon, smooth animated navbar, and `vitest-axe` + `sloplint` verification.
- **Phases 17–18**: Added multi-origin `CORS_ORIGIN`, `trust proxy`, `render.yaml`, `frontend/vercel.json`, [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and this `README.md` with final verification audits. (Phase 16 Playwright/screenshots skipped so screenshots can be added manually.)

### Where I Corrected or Disagreed with the AI
*[Author TODO: Review [docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md) and write in your own words where you caught/corrected AI decisions — e.g., catching `antigravity@users.noreply.github.com` linking to a stranger's GitHub profile, reconciling `hallmark` + clean animations with `DESIGN_BRIEF.md`, diagnosing Windows Node `c-ares` `querySrv ECONNREFUSED` against MongoDB Atlas, `cors` string vs array reflection, and skipping Phase 16 to supply screenshots yourself.]*

### Reflection on the Impact on My Workflow
*[Author TODO: Write in your own words how strict TDD prompts, phased planning, subagent delegation, and automated test/coverage gates affected your development speed, code quality, and debugging confidence.]*

## Author

**Anas Ali** — [GitHub (@anasali79)](https://github.com/anasali79)
