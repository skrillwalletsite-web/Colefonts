# ColeFonts V6 verification

- PASS: TypeScript + Vite production build with test-only Supabase settings.
- PASS: Automated catalogue test: eight illustrations; PL then LaLiga; actual
  upload replaces matching illustration; disabled league and legacy/destination
  World Cup visibility; long-season search; no sample download.
- PASS: Four league visual samples and four UCL visual samples saved as WebP;
  seven full landscape kit images at 1560 x 976 available locally.
- PASS: Existing v4 private original/raster preview infrastructure retained;
  V6 migration adds is_hot and enforces dual legacy-country visibility through
  the same existing security-definer helper. SQL is idempotent, additive, and
  does not delete records.
- Browser interaction test NOT run: this workspace does not contain a runnable
  Chromium executable. Validate three-second rotation and swiping on deployment.
- SQL not executed against a live Supabase or local Postgres. Run V6 SQL before
  deploying. No production project or live database was accessed.

To repeat catalogue test from the extracted source:
./node_modules/.bin/esbuild src/catalogue.ts --bundle --platform=node --format=cjs --define:import.meta.env.VITE_SUPABASE_URL='"https://colefonts-test.supabase.co"' --define:import.meta.env.VITE_SUPABASE_ANON_KEY='"local-test-only"' --outfile=/tmp/colefonts-v6-catalogue.cjs
node tests/catalogue-v6.test.cjs /tmp/colefonts-v6-catalogue.cjs
