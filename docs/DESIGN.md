# Design specification: Event Ticket Booking System

This document locks the visual system, typography, layout wireframes, motion, and copy rules for the **Box Office** frontend (`frontend/`). It implements `docs/DESIGN_BRIEF.md` and satisfies the Hallmark Floor (`~/.agents/skills/hallmark/SKILL.md`).

---

## 1. Subject, audience, and the one memorable idea

- **Subject**: An online box office for live events in India across concerts, conferences, sports, theatre, and other programmes. All monetary values use INR (`en-IN` grouping, `₹`), and all dates and times render in the user's local timezone with the timezone abbreviation or name visible.
- **Audience**: Ticket buyers (primarily on mobile phones from `320px` upward) and box-office administrators managing events and seat inventory on desktop and tablet viewports.
- **The one memorable idea (the printed ticket)**: Printed-ticket vernacular is the single decorative and structural motif across the product. Every event row, booking confirmation, and booking record is split into two distinct paper surfaces separated by a `1px` dashed perforation and two semi-circular punch notches:
  1. **Main body**: What the event is (plain-text category label, poster-set event title, venue, local date and time, and uppercase `eventCode`).
  2. **Ticket stub**: What can be bought or claimed (tabular INR price, remaining seats or ticket count, low-stock / status indicator, and the primary action button or `Void` stamp).
- Everything outside the ticket stays flat, quiet, and separated strictly by `1px` borders and spacing.

---

## 2. Colour system

### Core named palette (6 named hex tokens + structural borders)

| Token | Name | Hex | OKLCH approx | Role |
| --- | --- | --- | --- | --- |
| `--color-paper` | **Chalk Paper** | `#F4F6F6` | `oklch(96.8% 0.004 196)` | Page ground behind all views; cool mineral paper, never warm cream. |
| `--color-stock` | **Ticket Stock** | `#FCFEFE` | `oklch(99.3% 0.003 196)` | Primary ticket body, modal surface, input fill, and admin table surface (tinted off pure `#FFFFFF`). |
| `--color-stub` | **Stub Wash** | `#E8EEEE` | `oklch(94.1% 0.008 196)` | Secondary ticket stub surface, hover row wash, and loading skeleton base. |
| `--color-ink` | **Carbon Ink** | `#162223` | `oklch(23.5% 0.016 196)` | Headings, event titles, INR figures, and body prose (never `#0B0B0B`, `#111`, or `#000`). |
| `--color-muted` | **Slate Muted** | `#4B5B5D` | `oklch(46.2% 0.018 196)` | Venue names, timezone captions, form labels, and table headers. |
| `--color-accent` | **Peacock Teal** | `#0B5E62` | `oklch(45.2% 0.074 196)` | Primary actions (`Book tickets`, `Sign in`), active navigation state, and `:focus-visible` ring. |

Supporting interactive and border tokens derived directly from the core six:
- `--color-accent-hover`: `#08474A` (darker Peacock Teal for primary button `:hover`)
- `--color-accent-ink`: `#FCFEFE` (Ticket Stock ink on Peacock Teal buttons)
- `--color-focus`: `#0B5E62` (2px solid `:focus-visible` ring with 2px offset)
- `--color-rule`: `#C3CECF` (1px hairline dividers and ticket perforation dashes)
- `--color-field-edge`: `#738486` (1px border for text inputs, selects, and secondary outline buttons; meets WCAG 3:1 UI contrast)

### Status colours

| Status | Token pair | Foreground Hex | Surface Hex | Border Hex | Meaning |
| --- | --- | --- | --- | --- | --- |
| `confirmed` | **Forest Emerald** | `#146C43` | `#E6F4EC` | `#9ACFB4` | Confirmed booking ticket and positive toast banner. |
| `cancelled` | **Void Crimson** | `#B0232C` | `#FCEBED` | `#E6B0B5` | Cancelled booking `Void` stamp, destructive confirm, and error alerts. |
| `lowStock` | **Burnished Amber** | `#8A4700` | `#FDF1E1` | `#E5C392` | Events with `1` to `10` seats left (`Only N left`), plus warning prompts. |

### Verified WCAG AA contrast ratios

Computed directly with WCAG 2.1 relative luminance:

| Pair (Foreground / Background) | Ratio | Threshold | Result |
| --- | --- | --- | --- |
| Carbon Ink (`#162223`) / Chalk Paper (`#F4F6F6`) | `15.04:1` | `>= 4.5:1` | Pass (AAA) |
| Carbon Ink (`#162223`) / Ticket Stock (`#FCFEFE`) | `16.12:1` | `>= 4.5:1` | Pass (AAA) |
| Carbon Ink (`#162223`) / Stub Wash (`#E8EEEE`) | `13.90:1` | `>= 4.5:1` | Pass (AAA) |
| Slate Muted (`#4B5B5D`) / Chalk Paper (`#F4F6F6`) | `6.55:1` | `>= 4.5:1` | Pass (AA) |
| Slate Muted (`#4B5B5D`) / Ticket Stock (`#FCFEFE`) | `7.02:1` | `>= 4.5:1` | Pass (AAA) |
| Slate Muted (`#4B5B5D`) / Stub Wash (`#E8EEEE`) | `6.06:1` | `>= 4.5:1` | Pass (AA) |
| Field Edge (`#738486`) / Ticket Stock (`#FCFEFE`) | `3.86:1` | `>= 3.0:1` | Pass (UI AA) |
| Field Edge (`#738486`) / Chalk Paper (`#F4F6F6`) | `3.60:1` | `>= 3.0:1` | Pass (UI AA) |
| Ticket Stock (`#FCFEFE`) / Peacock Teal (`#0B5E62`) | `7.43:1` | `>= 4.5:1` | Pass (AAA) |
| Ticket Stock (`#FCFEFE`) / Peacock Hover (`#08474A`) | `10.32:1` | `>= 4.5:1` | Pass (AAA) |
| Peacock Teal (`#0B5E62`) / Chalk Paper (`#F4F6F6`) | `6.93:1` | `>= 4.5:1` | Pass (AA) |
| Forest Emerald (`#146C43`) / Confirmed Tint (`#E6F4EC`) | `5.69:1` | `>= 4.5:1` | Pass (AA) |
| Void Crimson (`#B0232C`) / Cancelled Tint (`#FCEBED`) | `5.84:1` | `>= 4.5:1` | Pass (AA) |
| Burnished Amber (`#8A4700`) / Low-Stock Tint (`#FDF1E1`) | `6.32:1` | `>= 4.5:1` | Pass (AA) |

### Explicit exclusions

- No warm cream with terracotta, no near-black with acid green or vermilion, no purple or indigo gradients, and no default Tailwind grey/indigo/slate swatches.
- No gradients, glassmorphism, `backdrop-filter`, glow effects, or decorative box shadows.
- Event category (`concert`, `conference`, `sports`, `theatre`, `other`) renders as plain sentence-case text in Slate Muted (`#4B5B5D`), never as coloured pills.

---

## 3. Typography

Two self-hosted font families bundled via `@fontsource` (verified on npm at `5.3.1`), strictly excluding all banned and saturated defaults.

### Font families and justification

1. **Display (`--font-display`)**: `"Antonio", ui-sans-serif, sans-serif` via `@fontsource/antonio` (`700`).
   - **Deliberate rationale**: Antonio is a condensed neo-grotesk modelled on traditional print poster gothic faces. In Indian live-event ticketing, venues and titles ("Prateek Kuhad Silhouettes Tour", "Bengaluru Open Comedy Showcase", "NCPA Symphony Gala") must read with stage-bill authority while wrapping gracefully inside a two-column programme ticket on `320px` to `1440px` screens. Unlike wide geometric faces that break awkwardly on long names or fragile hairline serifs that lose legibility at `22px`, Antonio holds crisp vertical rhythm at `700` weight in sentence case.
2. **Body and UI (`--font-body`)**: `"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif` via `@fontsource/ibm-plex-sans` (`400`, `600`).
   - **Deliberate rationale**: IBM Plex Sans is an engineered humanist-grotesk with open counters, strong contrast against condensed Antonio, and native OpenType `tabular-nums` (`tnum`) support so INR prices (`₹1,450.00`), seat tallies, dates, and admin table columns align vertically without jitter. Labels use IBM Plex Sans (`400` or `600`), never a monospace costume.

### Weight budget and typographic rules

- **Maximum 3 weights across the app**: `400` (regular prose, inputs, metadata), `600` (strong labels, buttons, INR totals, table headings, status badges), `700` (`Antonio` display titles and page headings).
- **Sentence case everywhere**: Never use `text-transform: uppercase` or `letter-spacing > 0.02em` on labels, table heads, navigation links, or category text. (Persisted `eventCode` values such as `MUM-JAZZ-01` are uppercase domain identifiers from the backend, set in `IBM Plex Sans` `600` with `font-variant-numeric: tabular-nums` and `0.01em` tracking.)
- **No single accented word in headings**: Every heading uses one colour, one weight, and one style.
- **Line wrap and measure**: Headings use `overflow-wrap: break-word; min-width: 0; text-wrap: balance;`. Body prose uses `text-wrap: pretty; max-width: 65ch;` (never exceeding `80ch`).

### Type scale

| Role | Token | Size | Line height | Font & Weight | Usage |
| --- | --- | --- | --- | --- | --- |
| Page title (`h1`) | `--text-2xl` | `1.875rem` (30px) | `1.12` | `Antonio` 700 | Route title, wordmark anchor, confirmation headline |
| Ticket title (`h2` / `h3`) | `--text-xl` | `1.5rem` (24px) | `1.14` | `Antonio` 700 | Event name on programme tickets, modal header |
| Section date heading | `--text-lg` | `1.25rem` (20px) | `1.25` | `IBM Plex Sans` 600 | Date group (`Today`, `Tomorrow`, `Sat, 18 Apr 2026`) |
| Body, inputs, buttons | `--text-base` | `1rem` (16px) | `1.5` | `IBM Plex Sans` 400 / 600 | Primary UI controls, nav, table cells, modal body |
| Labels & table heads | `--text-sm` | `0.875rem` (14px) | `1.4` | `IBM Plex Sans` 400 / 600 | Form labels, venue/category metadata, badges |
| Captions & field hints | `--text-xs` | `0.8125rem` (13px) | `1.4` | `IBM Plex Sans` 400 | Timezone note, validation error, password rule hint |

All numeric figures (INR prices, ticket counts, seats left, timestamps, booking totals) apply `font-variant-numeric: tabular-nums`.

---

## 4. Layout & ASCII wireframes

### Global shell and alignment

- **Top navigation bar**: Flat `Ticket Stock` (`#FCFEFE`) header with a `1px` bottom border (`#C3CECF`). Left: wordmark (`Box Office`) linking to `/` (`Antonio` 700, `1.5rem`). Right: single-row text links (`Events`, `My Bookings`, plus `Manage Events` for `role === 'admin'`), user name, and `Sign out` button. On narrow mobile (`< 640px`), secondary links collapse cleanly into a compact accessible menu button (`min-height: 44px`).
- **Container**: Centered `max-width: 1360px` with `16px` mobile gutters and `32px` desktop gutters so ultra-wide screens grow outer margins rather than stretching ticket lines past `80ch`.
- **Text alignment**: Left-aligned throughout all programme rows, forms, modals, and table columns (right-aligned numeric columns only inside desktop data tables for INR and seat alignment).

### One sentence per page

1. **`/` (Dashboard)**: Opens directly with the inline search and filter bar (name/venue text input, category select, date range, price range, clear control) above a date-grouped programme (`Today`, `Tomorrow`, then weekday and date) of perforated event tickets in 1 column on mobile/tablet and 2 columns on wide screens.
2. **`/login` (Sign in)**: Presents a single centred column (`max-width: 420px`) on Chalk Paper containing the wordmark, email and password fields, primary `Sign in` button, and a link to register, without split panels or taglines.
3. **`/register` (Create account)**: Presents a single centred column (`max-width: 420px`) on Chalk Paper containing the wordmark, name, email, and password fields with visible password rules, primary `Create account` button, and a link to sign in.
4. **`/my-bookings` (My Bookings)**: Displays the user's bookings newest first in a single left-aligned column of perforated tickets, showing ticket quantity, INR total, local booking time, status badge (`Confirmed` or `Void`), and an inline `Cancel booking` button only when cancellable.
5. **`/admin/events` (Admin Events)**: Provides a dense, full-width horizontal-rule inventory table on desktop (`eventCode`, `name`, `venue`, `category`, local `dateTime`, `ticketPrice`, `seatsAvailable`, inline row actions) that restacks into labelled blocks on mobile, paired with modal forms to create/edit events and add seats, without stat tiles or widgets.

### Wireframe (a): Dashboard programme ticket row with perforated stub

Desktop (`>= 640px` inner ticket split; `2-col` programme grid at `>= 1024px`):

```text
+------------------------------------------+  ()  +---------------------+
| Concert                         MUM-201  |  :   | Price               |
|                                          |  :   | ₹1,450.00           |
| Prateek Kuhad Silhouettes Tour           |  :   |                     |
|                                          |  :   | 8 seats left        |
| Venue: NCPA Jamshed Bhabha, Mumbai       |  :   | (Low stock)         |
| Date:  Sat, 18 Apr 2026                  |  :   |                     |
| Time:  7:30 PM IST                       |  :   | [  Book tickets   ] |
+------------------------------------------+  ()  +---------------------+
  Ticket Stock (#FCFEFE)                      ^    Stub Wash (#E8EEEE)
                                              Perforation + half-circle notches
```

Mobile (`< 640px`, vertical perforation between main body and stub):

```text
+-----------------------------------------------+
| Concert                              MUM-201  |
| Prateek Kuhad Silhouettes Tour                |
| Venue: NCPA Jamshed Bhabha, Mumbai            |
| Date:  Sat, 18 Apr 2026                       |
| Time:  7:30 PM IST                            |
() - - - - - - - - - - - - - - - - - - - - - - ()
| ₹1,450.00        8 seats left (Low stock)     |
| [              Book tickets               ]   |
+-----------------------------------------------+
```

### Wireframe (b): Booking modal

Keyboard-trapped modal (`role="dialog"`, `aria-modal="true"`, Escape closes, focus returns to trigger):

```text
+--------------------------------------------------+
| Book tickets                                 [X] |
|--------------------------------------------------|
| Prateek Kuhad Silhouettes Tour                   |
| NCPA Jamshed Bhabha, Mumbai                      |
| Date: Sat, 18 Apr 2026, 7:30 PM IST               |
| Availability: 8 seats left                       |
|--------------------------------------------------|
| Number of tickets                                |
| [ - ]   [  2  ]   [ + ]      ₹1,450.00 per seat  |
|                                                  |
| Total amount                     ₹2,900.00       |
|                                                  |
| (Inline API/validation error banner if any)      |
|--------------------------------------------------|
| [ Cancel ]                      [ Book tickets ] |
+--------------------------------------------------+
```

### Wireframe (c): Booking confirmation ticket

Rendered immediately inside the dialog (or confirmation sheet) upon `201 Created`:

```text
+------------------------------------+  ()  +--------------------+
| Tickets booked                     |  :   | Status             |
|                                    |  :   | [ Confirmed ]      |
| Prateek Kuhad Silhouettes Tour     |  :   |                    |
|                                    |  :   | Tickets: 2         |
| Venue:  NCPA Jamshed Bhabha        |  :   | Each:    ₹1,450.00 |
| Event:  Sat, 18 Apr 2026, 7:30 PM  |  :   | Total:   ₹2,900.00 |
| Code:   MUM-201                    |  :   |                    |
| Booked: 12 Apr 2026, 2:15 PM IST   |  :   | Ref: 661a...9c04   |
+------------------------------------+  ()  +--------------------+
| [ View my bookings ]                                  [ Done ] |
+----------------------------------------------------------------+
```

### Wireframe (d): My Bookings row with confirmed and void states

Confirmed upcoming booking:

```text
+------------------------------------------+  ()  +---------------------+
| Confirmed   Ref: 661a9c04       MUM-201  |  :   | 2 tickets           |
| Prateek Kuhad Silhouettes Tour           |  :   | ₹2,900.00           |
| Venue:  NCPA Jamshed Bhabha, Mumbai      |  :   | (₹1,450.00 each)    |
| Event:  Sat, 18 Apr 2026, 7:30 PM IST    |  :   |                     |
| Booked: 12 Apr 2026, 2:15 PM IST         |  :   | [ Cancel booking  ] |
+------------------------------------------+  ()  +---------------------+
```

Cancelled booking (`status === 'cancelled'` — muted ink + crisp `Void` stamp, no cancel action):

```text
+------------------------------------------+  ()  +---------------------+
| [ Void ]    Ref: 661a8b12       DEL-104  |  :   | 1 ticket            |
| Indie Brass Quartet Evening              |  :   | ₹950.00             |
| Venue:  Kamani Auditorium, New Delhi     |  :   |                     |
| Event:  Wed, 22 Apr 2026, 6:30 PM IST    |  :   | Cancelled on        |
| Booked: 10 Apr 2026, 11:04 AM IST        |  :   | 11 Apr 2026, 9:20AM |
+------------------------------------------+  ()  +---------------------+
```

### Wireframe (e): Admin table & form

Desktop table (`>= 1024px`, horizontal rules only, sentence-case headers, visible `eventCode` and local `dateTime`):

```text
Events inventory                                        [ + Create event ]
---------------------------------------------------------------------------
Code      Event & Venue              Category    Date & Time       Price     Seats  Actions
---------------------------------------------------------------------------
MUM-201   Prateek Kuhad Tour         Concert     18 Apr 2026       ₹1,450.00    8   [Edit] [Add seats] [Delete event]
          NCPA Jamshed Bhabha, Mum               7:30 PM IST
---------------------------------------------------------------------------
BLR-088   India Cloud Summit         Conference  20 Apr 2026       ₹3,200.00  140   [Edit] [Add seats] [Delete event]
          NIMHANS Convention, Blr                9:00 AM IST
---------------------------------------------------------------------------
```

Mobile stacked row (`< 1024px`):

```text
+-----------------------------------------------+
| Concert                              MUM-201  |
| Prateek Kuhad Silhouettes Tour                |
| NCPA Jamshed Bhabha, Mumbai                   |
| Date: 18 Apr 2026, 7:30 PM IST                |
| Price: ₹1,450.00          Seats left: 8       |
| [ Edit ]  [ Add seats ]  [ Delete event ]     |
+-----------------------------------------------+
```

Create / Edit Event form dialog (and separate compact Add seats dialog):

```text
+--------------------------------------------------+
| Create event                                 [X] |
|--------------------------------------------------|
| Event code       [ MUM-201                     ] |
| Event name       [ Prateek Kuhad Tour          ] |
| Venue            [ NCPA Jamshed Bhabha, Mumbai ] |
| Category         [ Concert                  v  ] |
| Date and time    [ 2026-04-18T19:30            ] |
| Ticket price (₹) [ 1450                        ] |
| Seats available  [ 120                         ] | (Create only; hidden on Edit)
|--------------------------------------------------|
| [ Cancel ]                      [ Create event ] |
+--------------------------------------------------+
```

---

## 5. Principles & motion

### Visual restraint principles

1. **One containment layer**: Tickets sit directly on Chalk Paper (`#F4F6F6`) with a `1px` border (`#C3CECF`) and zero drop shadow. Never nest a card inside a card.
2. **One small control radius**: Inputs, buttons, modal sheets, and ticket corners share `--radius-control: 6px` (`--radius-ticket: 8px`). The only circular geometry in the entire interface is the pair of ticket perforation punch notches.
3. **Functional icons only**: Use `lucide-react` sparingly for direct actions and form affordances (`X`, `Plus`, `Minus`, `Calendar`, `Search`, `Menu`, `Check`, `AlertCircle`). Never place an icon beside every table label or inside a decorative rounded coin. Never use emoji.
4. **No structural fluff**: Zero `01 / 02 / 03` sequence numbers, zero middle-dot-stuffed prose tags, zero arrow glyphs (`->` / `→`) inside button labels.

### Motion rules

- **Allowed properties only**: Transitions and `@keyframes` animate strictly `transform` and `opacity` (plus instant/short `background-color`, `border-color`, and `color` state changes). Never use `transition: all`, and never animate `width`, `height`, `top`, `left`, `margin`, or `padding`.
- **Timing tokens**:
  - `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` (entrances)
  - `--ease-in: cubic-bezier(0.7, 0, 0.84, 0)` (exits)
  - `--dur-micro: 120ms` (button active press `translateY(1px)`, ticket stepper quantity tick)
  - `--dur-short: 200ms` (modal entrance, toast reveal, ticket border contrast on hover)
  - `--dur-long: 280ms` (booking confirmation stub reveal)
- **Specific feedback choreography**:
  - **Modal open**: `dialog-enter` fades `opacity: 0 -> 1` and translates `translateY(8px) scale(0.99) -> translateY(0) scale(1)` over `200ms`.
  - **Stepper tick**: `stepper-tick` runs a `120ms` `scale(0.96) -> scale(1)` micro-pulse on the numeric ticket count when `+` or `-` is clicked.
  - **Confirmation stub reveal**: `stub-confirm` fades `opacity: 0 -> 1` and translates `translateY(6px) -> translateY(0)` over `280ms`.
  - **Toast feedback**: `toast-enter` slides `translateY(8px) -> translateY(0)` with `opacity: 0 -> 1` over `200ms`.
  - **Focus rings**: `:focus-visible` appears instantaneously (`transition: none`, `2px solid var(--color-focus)`, `outline-offset: 2px`).
  - **Reduced motion**: `@media (prefers-reduced-motion: reduce)` forces `animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important;`.

---

## 6. Copy & vocabulary

### Action and outcome vocabulary

Every trigger and confirmation message uses one consistent verb and noun across all screens:

| Trigger / Button label | Toast / Success confirmation |
| --- | --- |
| `Book tickets` | `Tickets booked` |
| `Cancel booking` | `Booking cancelled` |
| `Add seats` | `Seats added` |
| `Delete event` | `Event deleted` |
| `Create event` | `Event created` |
| `Save changes` | `Event updated` |
| `Sign in` | (Navigates to `/` or redirect target) |
| `Create account` | (Navigates to `/`) |
| `Clear filters` | (Resets search criteria) |
| `Retry` | (Re-fetches failed query) |

### Empty state patterns

Every empty state explains what is empty and provides one direct recovery action:
- **Dashboard (no filters active)**: `"No upcoming events are listed right now."` (Plus `"Create event"` link if signed in as admin.)
- **Dashboard (filters active)**: `"No events match these filters."` + action button `"Clear filters"`.
- **My Bookings**: `"You have no bookings yet."` + action link `"Browse events"`.
- **Admin Events**: `"No events exist yet. Create an event to open ticket sales."` + action button `"Create event"`.

### Error state patterns

Errors state clearly what went wrong and how to fix it. Never apologize, never write `"Oops"`, and never use exclamation marks:
- **Invalid credentials (`401`)**: `"Sign-in failed. Check your email and password, then try again."`
- **Duplicate registration (`409`)**: `"An account with this email already exists. Sign in or use another email."`
- **Insufficient seats (`409`)**: `"Only 4 seats remain for this event. Lower the ticket count to 4 or fewer."`
- **Event already started (`409`)**: `"This event has already started and can no longer be booked."` (Or `"cannot be cancelled"` on cancellation.)
- **Event has bookings (`409` delete)**: `"This event cannot be deleted because bookings already exist."`
- **Duplicate event code (`409`)**: `"This event code is already in use. Enter a different code."`
- **Network / fetch failure**: `"Unable to load events. Check your connection and retry."` + `"Retry"` button.

### Banned copy

Never use: `seamless`, `elevate`, `unlock`, `discover`, `effortless`, `journey`, `curated`, `delight`, `Welcome back!`, `Oops`, lorem ipsum, `"Event 1"`, `"Test"`, or exclamation marks.

Sample and seed data always reflects realistic Indian cities, venues, and INR pricing (for example, Bengaluru, Mumbai, New Delhi, Pune, Hyderabad, Chennai; Chowdiah Memorial Hall, NCPA Jamshed Bhabha Theatre, Mahalaxmi Racecourse, Bharat Mandapam; `₹750.00` to `₹4,500.00`).

---

## 7. Review log (Hallmark Floor & Brief audit)

| Check / Instinct | Initial generic default | What changed in this spec | Reason |
| --- | --- | --- | --- |
| Ground & accent palette | Warm off-white (`#FAF7F2`) + terracotta (`#C85A32`) or dark slate (`#111`) + indigo/emerald | **Chalk Paper (`#F4F6F6`) + Ticket Stock (`#FCFEFE`) + Stub Wash (`#E8EEEE`) + Carbon Ink (`#162223`) + Peacock Teal (`#0B5E62`)** | Explicitly avoids `DESIGN_BRIEF.md` banned cream+terracotta, `#111`/`#0B0B0B`, purple/indigo, and Tailwind default swatches (`Gate 65`, `Gate 74`, `Gate 7b`). |
| Typography | Inter / Space Grotesk / Playfair Display or monospace metadata chips | **`Antonio` (`700`) display + `IBM Plex Sans` (`400`, `600`) body with `tabular-nums`** | Avoids all banned & catalog-used fonts (`Gate 1`, `fonts.md`), keeps weight count to 3 (`F19`), gives poster presence on ticket titles while aligning INR figures (`F6`), and eliminates monospace costume on labels (`Gate 64`). |
| Category labels | Coloured category pills (`bg-blue-100`, `bg-purple-100`) | **Plain sentence-case text in Slate Muted (`#4B5B5D`)** | Enforces `DESIGN_BRIEF.md` ("Category is a plain text label, not a rainbow of coloured pills") and avoids decorative colour noise (`Gate 23`). |
| Card chrome & shadows | Elevated rounded cards with soft grey drop shadows (`shadow-md`) | **Flat `1px` rules (`#C3CECF`) and paper-tone split (`#FCFEFE` vs `#E8EEEE`) at perforation** | Enforces no decorative shadows (`F24`) and concentrates the single memorable idea on the ticket perforation. |
| Label typography | Tracked uppercase eyebrows (`CONCERT`, `EVENT CODE`) above headings | **Sentence-case labels (`Concert`, `Event code`) with `<= 0.01em` tracking** | Enforces Hallmark Floor `Gate 54` (no eyebrows) and `Gate 67` (no tracked-caps small labels). |
| Punctuation & icons | Middle-dot joined lines (`Mumbai · Sat 18 Apr · ₹1,450`) and `->` arrows on CTAs | **Explicit labelled fields (`Venue:`, `Date:`, `Time:`) and plain verbs (`Book tickets`)** | Enforces `Gate 63` and `DESIGN_BRIEF.md` shape rules. |
| Motion & focus | `transition-all duration-200`, faded focus outlines | **Explicit `transform`/`opacity` animations (`120ms`–`280ms`), instant `:focus-visible`, `prefers-reduced-motion: reduce`** | Enforces `Gate 10a`, `Gate 15`, `Gate 26a`, and `Gate 27`. |

---

## 8. AI-slop pre-implementation checklist

- [x] No cream + terracotta, no near-black + acid green/vermilion, no purple/indigo gradient.
- [x] No font from banned list; max 2 families (`Antonio`, `IBM Plex Sans`); no monospace face on labels.
- [x] No identical shadowed cards; separation strictly via `1px` borders and spacing.
- [x] No gradient washes, glass, blur, or glow.
- [x] No tracked ALL-CAPS eyebrow labels, no single accented word in a heading, no unnecessary labels above content.
- [x] No `01 / 02 / 03` markers, no middle-dot meta strings, no arrow glyphs on buttons.
- [x] `transform` and `opacity` animations only; zero `transition: all`; `prefers-reduced-motion: reduce` fallback included.
- [x] No emoji, no decorative icons, no stock illustration.
- [x] Copy strictly uses action->outcome vocabulary, explanatory errors without apology or `!`, and zero banned words.
- [x] No `#0B0B0B` / `#111` / `#000` / `#FFF`; every colour maps to token variables.
- [ ] Screenshots at `390px` and `1440px` + `sloplint --render` verification (executed at the end of Phase 10 UI implementation).
