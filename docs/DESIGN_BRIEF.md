# Design brief: Event Ticket Booking System

This brief pins the visual direction. Where it speaks, follow it exactly. Where it is silent, follow the `hallmark` design skill (`~/.agents/skills/hallmark/SKILL.md`) and do not fall back on generic defaults.

## Subject, audience, job

- Subject: an online box office for live events in India: concerts, conferences, sports and theatre. Prices are in INR.
- Audience: ticket buyers, mostly on phones, and a small number of admins who manage events and seats.
- Primary job: find an event, see how many seats are left, book tickets with confidence, and cancel without friction.

## The one memorable idea: the ticket

- Printed-ticket vernacular is the only decorative idea in the product. An event is shown as a ticket: a main section with the event details and a stub, separated by a perforation, carrying the price and the seats left.
- The perforation carries meaning: it separates what the event is from what can be bought. Reuse it in the booking confirmation (the confirmation is the ticket: event, number of tickets, total, booking time) and in My Bookings. A cancelled booking is marked void.
- Spend boldness here and nowhere else. Everything around it stays quiet and flat.

## Layout

- Dashboard: no hero banner. The page opens with the search and filter bar, then a programme of events grouped by date (Today, Tomorrow, then weekday and date). One column on mobile, two on wide screens. Not a grid of identical cards.
- Auth pages: one centred column on a plain background with the wordmark. No split-screen panel, no tagline.
- Admin: a dense, honest table on desktop (date visible, event code visible), stacked rows on mobile. No stat tiles or dashboard widgets.
- Left-align text. Keep line lengths under 80 characters.

## Colour

- Propose 4 to 6 named hex values with roles, plus status colours for confirmed, cancelled and low stock. Check AA contrast.
- Not allowed as the identity: warm cream with terracotta; near-black with acid green or vermilion; purple or indigo gradients; the default Tailwind palette.
- Category is a plain text label, not a rainbow of coloured pills.
- No gradients, no glass or blur, no decorative shadows. Use 1px borders and spacing for separation.

## Type

- At most two families, clearly different from each other. Self-host them with `@fontsource`.
- Not allowed: Inter, Roboto, Open Sans, Lato, Arial, system-ui as the identity, Poppins, Space Grotesk, DM Sans, Playfair Display.
- Event titles are set as poster-style display type. Choose the face deliberately and justify it in `docs/DESIGN.md`. Body text is plain and legible. Use tabular numerals for prices, seats and dates.
- Sentence case everywhere. No tracked ALL-CAPS labels. No single accented word in a heading.

## Shape and structure

- One small radius for controls. The only circles are the ticket notches.
- Numbering, dividers and borders appear only where they carry information. No 01 / 02 / 03 markers; the content is not a sequence.
- No meta strings joined with middle dots; use labelled fields. No arrow glyph appended to buttons or links.
- Icons are few and functional (close, plus, minus, calendar). No icon beside every label. No emoji.

## Motion

- Clean, responsive animations using only `transform` and `opacity` (never `transition: all`, and never animating layout properties like `width`, `height`, `top`, or `left`).
- Prioritize crisp action-driven feedback: modal open/close transitions, quantity stepper ticks, booking confirmation stub stamp/reveal, toast notifications, and subtle tasteful ticket/button micro-interactions.
- Keep motion purposeful and restrained (no noisy looping effects or heavy bounce), and wrap all animations/transitions in a `prefers-reduced-motion: reduce` fallback.

## Copy

- Plain verbs, active voice, sentence case. One name per action across the whole product: Book tickets -> Tickets booked; Cancel booking -> Booking cancelled; Add seats -> Seats added; Delete event -> Event deleted.
- Errors say what went wrong and how to fix it. No apologies, no exclamation marks.
- Empty states invite an action, for example: "No events match these filters. Clear filters."
- Banned words: seamless, elevate, unlock, discover, effortless, journey, curated, delight, "Welcome back!".
- Seed and screenshot content is realistic: Indian cities and venues, believable names, dates and INR prices. Never "Event 1", lorem ipsum or "Test".

## Quality floor

Mobile-first from 320 to 1440 px, visible keyboard focus, AA contrast, keyboard-operable modals, reduced motion respected.

## Process (Hallmark + design plan)

1. Write `docs/DESIGN.md` first: Color (4 to 6 named hex values), Type (families, roles, scale), Layout (one sentence per page plus an ASCII wireframe for the dashboard row, booking modal, confirmation ticket, My Bookings row and admin table), Principles (the single memorable element).
2. Review the plan against the generic defaults and Hallmark's Floor/gates. Anything that reads like what you would produce for any ticketing app gets revised. Record what changed and why in a "Review log" section.
3. Only after the plan is approved, write code, using only the tokens from the plan, and run Hallmark's `sloplint --render` checks.

## AI-slop checklist

Run this before any frontend phase is called done. Answer pass or fail with evidence for each item.

1. No cream plus terracotta, no near-black plus acid green, no purple or indigo gradient.
2. No font from the banned list, at most two families, no monospace face for small data labels.
3. No identical rounded cards with the same soft grey shadow; separation is by border and spacing.
4. No gradient washes, glass, blur or glow.
5. No tracked ALL-CAPS eyebrow labels, no single accented word in a heading, no unnecessary labels above content.
6. No 01 / 02 / 03 numbering, no middle-dot meta strings, no arrow glyphs on buttons.
7. Clean `transform`/`opacity` animations only (no `transition: all`, no looping animations, `prefers-reduced-motion` respected).
8. No emoji, no decorative icons, no stock illustration.
9. Copy follows the vocabulary: one name per action, errors explain the fix, no banned words.
10. Tinted near-black (#0B0B0B, #111) does not stand in for black; every colour comes from the token palette.
11. Screenshots at 390 px and 1440 px were taken and critiqued, and one decoration was removed.
