# V5 verification

- PASS — TypeScript and Vite production build.
- PASS — seven club configurations, 21 distinct kit entries, correct team namesets, all seven local WebP assets present with consistent dimensions (1560 x 976).
- PASS — all seven club configurations have three home/away/third entries; Arsenal is the only COLE 27 group; PSG, MLS and Saudi routes target their matching categories.
- PASS — static modulo-loop logic and Ligue 1 frontend configuration; standalone SQL and migration match; insert uses ON CONFLICT DO NOTHING.
- PASS — verified Ligue 1 logo is not a blank image.
- NOT RUN — real browser interaction: local Chromium launcher is present but its executable is missing. Visual and swiping behavior must be smoke-tested after installing.
- NOT RUN — SQL against live Supabase or local PostgreSQL, live admin upload, native iOS Safari, Vercel deployment.

## Previous version testing (historical, not rerun for V5)

# V4.1 verification — local testing, no production credentials used

- PASS — TypeScript and Vite production build.
- PASS — all eight bundled demo specimens, 36 actual glyphs per font, centered watermark raster, protection version 4 with center-v1 style.
- PASS — desktop Chromium displays three kit slides and moves automatically.
- PASS — mobile Chromium displays one kit, auto-advances, no horizontal page overflow.
- PASS — select club, select kit, pause, resume, native scroll, end-to-start loop.
- PASS — reduced-motion mode starts paused.
- PASS — browser fontkit generates original-font PNG with version 4 and center-v1 metadata.
- PASS — mocked existing V4 font refresh reads stored original, uploads new raster, updates preview path/metadata only and retains original font, price and publication status.
- Reviewed desktop/mobile header screenshots and sample raster.
- NOT RUN — live Supabase or Vercel deployment, real admin credentials, real payments, native iOS Safari. V4.1 doesn't alter SQL, access rules or payment implementation.

## Previous V4 verification (unchanged schema; historical checks)

- PASS — `npm run build`: TypeScript and Vite production build.
- PASS — all eight existing bundled specimen font files produce 36 glyphs and a version-4 PNG; watermark visibly baked into image.
- PASS — Chromium desktop rendering, no layout overflow at 390px, three linked kit previews with mobile selector and swipe scrolling.
- PASS — Chromium fontkit renderer: actual letters and digits from the original bundled font, independent of any legacy player name, correct version metadata.
- PASS — mocked public catalogue: protected signed image loads, legacy cover/specimen URLs are not requested, paid original font is not requested, no live custom tester.
- PASS — mocked admin session: one-click migration reads the stored original only in admin flow, uploads the protected PNG, changes the preview metadata/path only, retains original path, price and publish flag.
- PASS — local PostgreSQL-compatible PGlite test: full migration chain and V4 replay, source records and admin membership intact, all three font storage buckets private. Ordinary authenticated and anonymous roles can read only the visible released preview, approved crest and published free originals, even with an extra permissive legacy read policy. Paid files, legacy unwatermarked images, hidden/draft/orphan previews are blocked. Admin access remains.
- NOT RUN — actual Supabase Storage HTTP/cache behavior, Vercel deployment, real production admin login, real customer payments, and native iOS Safari. Test on the existing deployment after installing the SQL and source. Previously shared or cached images cannot be recalled.
