# Project memory

## Product intent & audience

- **Terrace Type**: a football-themed font download store (replaced a prior coffee shop project). Vite + React.
- Flagship font **Premier Style** (Premier League-style) is free; three additional paid fonts ($19–$29).
- Users: football fans/designers wanting downloadable football-style fonts; both free and paid (commercial licence) buyers.

## Brand personality & voice

- Energetic, matchday-inspired, fan-centric; bold and playful like stadium/scoreboard culture.

## Visual design & UX direction

- Deep pitch-green + lime color scheme; stadium photography; scoreboard-style bold headings.
- Football favicon.
- Homepage features Premier Style front and center.
- Font pages include a live type tester (editable text, resizable size) and a real download button serving installable .woff2 files from the public folder.
- Free/paid filter on the font catalog; free fonts download directly, paid fonts go through cart → checkout with a commercial licence option (one-time payment, perpetual use).
- Licensing page distinguishes free personal vs paid commercial use.

## Decisions, constraints & rationale

- User wants Premier League-style font as the major offering, with both free and paid tiers — free tier drives traffic, paid tier monetizes via licences.
- Real font files stored in `public/` so downloads genuinely work.
- Checkout is currently a demo — no real payments. Stripe integration identified as the next step for actual charging.

## Open questions & assumptions

- Which payment provider to use when going live (Stripe suggested).
- Whether additional fonts/themes beyond the current four will be added.
- Assumed commercial licence model = one-time payment, perpetual use; confirm terms desired.