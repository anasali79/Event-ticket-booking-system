# Design specification: Event Ticket Booking System (Hallmark Hum)

This document specifies the **Hallmark Hum** visual system (`https://www.usehallmark.com/themes/hum/`) applied across the **Box Office** frontend (`frontend/`), including the new public Home landing page (`/`) and protected app routes (`/events`, `/my-bookings`, `/admin/events`).

---

## 1. Colour system (Measured Hum Palette + Dark Mode)

### Light mode (`:root` — measured Hum reference)

| Token | CSS Value | sRGB Hex | Role |
| --- | --- | --- | --- |
| `--color-paper` | `oklch(97% 0.012 95)` | `#F7F5EC` | Warm grained cream page ground |
| `--color-paper-2` | `oklch(94.5% 0.018 95)` | `#F0EDE0` | Secondary paper band & ticket stub wash |
| `--color-paper-3` | `oklch(91% 0.022 95)` | `#E6E1D1` | Layered cut-paper back sheet |
| `--color-stock` | `oklch(98.8% 0.007 95)` | `#FCFBF6` | Elevated card stock, tickets, modals, inputs |
| `--color-ink` | `oklch(20% 0.014 255)` | `#12161C` | Primary ink, headings, pear/coral button text |
| `--color-ink-2` | `oklch(29% 0.014 255)` | `#272C32` | Secondary body prose |
| `--color-muted` | `oklch(47% 0.014 255)` | `#565B63` | Captions, metadata labels, field hints |
| `--color-rule` | `oklch(87% 0.016 95)` | `#E3DECF` | Hairline rules & ticket perforations |
| `--color-edge` | `oklch(83% 0.04 88)` | `#D8CEB6` | Tactile 3D bottom lip on secondary card stock |
| `--color-accent` | `oklch(87% 0.175 96)` | `#F7D21A` | Signature pear-yellow primary CTA & highlight sheet |
| `--color-accent-deep` | `oklch(72% 0.16 92)` | `#C9A000` | Tactile 3D bottom lip on pear primary CTA |
| `--color-accent-2` | `oklch(50% 0.17 250)` | `#0064BF` | Royal blue links & `:focus-visible` ring |
| `--color-accent-3` | `oklch(70% 0.2 22)` | `#FF5E63` | Coral danger/void signal (paired with `#12161C` ink for AA) |
| `--color-mint` | `oklch(82% 0.15 152)` | `#70E093` | Mint confirmation/growth surface |

### Dark mode (`[data-theme="dark"]`)
Adapts Hum's blue-black ink into night paper (`oklch(19% 0.014 255)`) with warm cream ink (`oklch(96% 0.012 95)`), keeping signature pear `#F7D21A`, bright sky links (`oklch(74% 0.14 245)`), mint, and coral while maintaining `>= 4.5:1` WCAG AA contrast.

---

## 2. Paper texture, shape & tactile controls

- **SVG grain & fibre**: Dual inline `feTurbulence` SVG overlays (`--grain` and `--fibre`) give paper bands, card stock, and pear CTAs organic tactile depth without external raster downloads.
- **Corner radii**: `--radius-card: 24px` (page sheets/modals), `--radius-ticket: 20px` (tickets), `--radius-stock: 16px` (buttons), `--radius-input: 14px` (fields), `--radius-pill: 999px` (filter chips & ticket notches).
- **Pressable 3D buttons**: Primary pear buttons and secondary card-stock buttons feature an inset hairline and solid bottom lip (`--edge: 5px`, rising to `7px` on hover and pressing down to `1px` on `:active`).
- **Perforated tickets**: Every event and booking renders as a two-part ticket with dashed `1px` perforation and semi-circular punch notches.

---

## 3. Typography

- **Display & UI**: `'Chillax', 'IBM Plex Sans', ui-rounded, ui-sans-serif, sans-serif` (`500` body/labels, `600` headings/buttons/figures), `-0.03em` tracking on display headings, `font-variant-numeric: tabular-nums` on all INR prices, dates, and seat counts.

---

## 4. Routes & page layout

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | **Hum HomePage**: Hero stage with interactive live ticket bench, category sheets, pear-highlighted workflow, and pear impact figures band |
| `/events` | Protected | **Events Dashboard**: Search & filter bar + date-grouped upcoming perforated tickets + booking modal |
| `/login` | Public | Centred card-stock Sign in form (redirects to `from` or `/events`) |
| `/register` | Public | Centred card-stock Create account form with live password checklist |
| `/my-bookings` | Protected | Personal booking history (`All / Confirmed / Cancelled` chips, `Void` cancelled stub, cancellation dialog) |
| `/admin/events` | Admin | Dense inventory table on desktop / stacked cards on mobile + Create/Edit/Add Seats/Delete modals |

---

## 5. Copy & anti-slop rules

- Sentence case everywhere; plain active verbs (`Start booking`, `Book tickets`, `Cancel booking`, `Add seats`, `Delete event`, `Clear filters`, `Retry`).
- Zero middle-dot (`·`) joined meta strings, zero arrow glyphs (`->` / `→`) on buttons, zero emojis, zero banned clichés (`seamless`, `elevate`, `unlock`, `discover`, `Welcome back!`).
