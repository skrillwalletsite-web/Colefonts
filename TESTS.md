# V4 verification (local; no production data used)

- PASS — `npm run build`: TypeScript and Vite production build.
- PASS — all eight existing bundled specimen font files produce 36 glyphs and a version-4 PNG; watermark visibly baked into image.
- PASS — Chromium desktop rendering, no layout overflow at 390px, three linked kit previews with mobile selector and swipe scrolling.
- PASS — Chromium fontkit renderer: actual letters and digits from the original bundled font, independent of any legacy player name, correct version metadata.
- PASS — mocked public catalogue: protected signed image loads, legacy cover/specimen URLs are not requested, paid original font is not requested, no live custom tester.
- PASS — mocked admin session: one-click migration reads the stored original only in admin flow, uploads the protected PNG, changes the preview metadata/path only, retains original path, price and publish flag.
- PASS — local PostgreSQL-compatible PGlite test: full migration chain and V4 replay, source records and admin membership intact, all three font storage buckets private. Ordinary authenticated and anonymous roles can read only the visible released preview, approved crest and published free originals, even with an extra permissive legacy read policy. Paid files, legacy unwatermarked images, hidden/draft/orphan previews are blocked. Admin access remains.
- NOT RUN — actual Supabase Storage HTTP/cache behavior, Vercel deployment, real production admin login, real customer payments, and native iOS Safari. Test on the existing deployment after installing the SQL and source. Previously shared or cached images cannot be recalled.
