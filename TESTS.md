# ColeFonts V2 verification

- npm ci: completed.
- npm run build: TypeScript typecheck and optimized Vite production build passed.
- Desktop browser (1440 px) and mobile browser (390 px): rendered and visually inspected.
- Mocked Supabase storefront: loaded seeded cards, searched name + year, filtered league + club + season, opened product and cart, verified non-live checkout message, displayed unauthenticated admin login and mobile menu, checked no horizontal overflow and no page errors.
- Mocked authorized dashboard: uploaded a font, saved the league/club/season metadata, published, edited and unpublished it.
- No live Supabase records were accessed or modified. The actual migration, storage policies and real font downloads must be verified on the user's Supabase project.

## V2.1 collection visibility
- TypeScript/Vite production build passed.
- PostgreSQL-compatible PGlite instance with a simulated Supabase auth/storage schema: applied original schema and both migrations; preserved existing custom uploaded font; verified 254 country entries; inserted MLS and country fonts with calendar years; toggled Nigeria off; verified anonymous collection, font record and file object reads denied; verified non-admin toggling blocked; re-ran the migration without resetting visibility; enabled Nigeria again and auto-registered a custom collection.
- Playwright with mocked Supabase: selected new categories, toggled Nigeria and Arsenal, verified hidden collection and direct font routes were unavailable, re-enabled Nigeria, added a custom MLS club, uploaded an MLS font with a four-digit year, searched and filtered country entries, and verified mobile layout without horizontal overflow.
- Live Supabase setup and live file serving remain to be verified by the owner.
- Replayed the full Supabase setup after hiding a collection; visibility was preserved. Mocked browser verified the confirmed category-wide Hide all / Show all actions for all 254 Country Fonts collections.
