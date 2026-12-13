# Design brief: Event Ticket Booking System (Hum Redesign)

This brief pins the visual direction following the user-selected **Hallmark Hum** reference (`https://www.usehallmark.com/themes/hum/`), tailored for an Indian live-event box office.

## Subject, audience, job

- Subject: an online box office for live events in India: concerts, conferences, sports and theatre. Prices are in INR (`₹`).
- Audience: event-goers browsing on phones or desktops, and admins managing event schedules and seat inventory.
- Primary job: explore upcoming live events, pick seats with confidence, book in INR without overselling, and cancel seamlessly before doors open.

## Visual direction: Hallmark Hum + Printed Ticket Stub

- **Cut-paper craft (`Hum`)**: Warm grained cream paper (`oklch(97% 0.012 95)` / `#F7F5EC`), bright card stock (`#FCFBF6`), deep blue-black ink (`#12161C`), and tactile 3D pressable card-stock controls with solid bottom lips that lift on hover and depress on press.
- **Triadic signal accents**: Pear yellow (`#F7D21A`) for primary CTAs and hero accent sheets, royal blue (`#0064BF`) for links and `:focus-visible` rings, coral (`#FF5E63`) for destructive/cancelled actions, and mint (`#70E093`) for confirmed/growth indicators.
- **Printed ticket stub motif**: Every bookable event, booking confirmation, and My Bookings item splits into a card-stock main section and a perforated stub (`1px` dashed divider + circular cut notches) holding price, remaining seats, status, and primary action.

## Architecture & layout

- **Public Home (`/`)**: Inspired directly by the `Hum` landing layout: bold `Chillax` hero headline + lead + tactile pear/card-stock actions paired with an interactive live ticket preview bench, followed by category card-stock sheets, pear-highlighted booking workflow, and a pear impact/stats band.
- **Events Dashboard (`/events`)**: Protected programme view opening with the search/filter bar (name, venue, category, date range, price range) and date-grouped perforated tickets (`Today`, `Tomorrow`, weekday + date).
- **Auth Pages (`/login`, `/register`)**: Centred card-stock column on grained cream paper with the `Box Office` wordmark.
- **My Bookings (`/my-bookings`)**: Filterable list of perforated tickets with `Confirmed` and `Void` states.
- **Admin Inventory (`/admin/events`)**: Dense horizontal-rule inventory table on desktop and stacked card-stock rows on mobile, with modal forms for create/edit/add-seats/delete.

## Typography

- **Primary face**: `Chillax` (`500`, `600`, loaded via Fontshare) with `IBM Plex Sans` fallback for `₹` INR glyphs and crisp `tabular-nums` column alignment.
- Sentence case everywhere. No tracked ALL-CAPS eyebrows, no single accented word inside headings.

## Motion & accessibility

- Crisp spring/snap feedback (`cubic-bezier(0.34, 1.56, 0.64, 1)` on primary tactile controls, `cubic-bezier(0.22, 1, 0.36, 1)` on modals, steppers, and toasts), strictly animating `transform`, `opacity`, `translate`, and button `--edge` shadows.
- Full `light` and `dark` mode support (`[data-theme="dark"]`) preserving WCAG AA contrast, instant `:focus-visible` outlines, >= 44px touch targets, and `@media (prefers-reduced-motion: reduce)` fallbacks.
