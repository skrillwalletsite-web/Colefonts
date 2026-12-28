# ColeFonts V6

Complete React/Vite source update for the existing Supabase and Vercel project.
Read V6-UPDATE-INSTRUCTIONS.txt before installing.

## Changes
- Red-and-white flat football wordmark, existing goal-net header and glass menu.
- Seven club dressing-room groups, each landscape slide showing all three kits.
  Slides advance every three seconds, with swipe, previous/next, club selection,
  pause and reduced motion support. Auto-rotation pauses when the page is hidden
  or the carousel is out of view.
- HOT FONTS first, Premier League and LaLiga prioritized. Select real uploads
  in the admin using the Hot switch. Latest Fonts shows actual uploads.
- UCL Fonts replaces the old Club Fonts public label, without changing its
  database identifier. Legacy club-specific records and competition metadata
  are kept (not silently reclassified as verified UCL fonts).
- World Cup Fonts replaces the national-team public Country Fonts category.
  Country rows are not deleted. Legacy country assets require both source and
  destination collection visibility; existing storage policies use the improved
  helper. Already issued signed URLs can remain valid until their expiry.
- Dedicated year/season options and search for every category.
- Eight watermarked illustrative specimens under league and club collections.
  Real files replace matching reference cards when published and visible.
  Samples are not sold or downloaded; no public custom-name preview is enabled.
  Actual fonts generate raster A–Z and 0–9 previews from supported glyphs, with
  one baked-in watermark. Uploads are private until explicitly made public.
- Previously uploaded legacy jerseys remain editable in their existing admin
  section. They do not drive the new main carousel.

## Deployment
First run the V6 incremental SQL in your existing Supabase project. Run the full
SUPABASE_SETUP.sql only for a fresh database. Vercel: framework Vite, build
command npm run build, output dist. Keep the two existing VITE_SUPABASE_URL and
VITE_SUPABASE_ANON_KEY settings; never put service-role keys in VITE variables.

```
npm ci
npm run dev
npm run build
```

See TESTS.md for checks. The current premium checkout remains demo-only. Actual
font and kit rights must be verified before commercial distribution. The
watermark cannot prevent all copying. No production app or database was changed.
