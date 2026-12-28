# ColeFonts V5 — seven dressing rooms, 21 kit previews and Ligue 1

This is a complete source update for the existing ColeFonts Vite + React + Supabase site. It is not a new project. Keep the current GitHub repository, Vercel project, environment variables and Supabase database.

## Updating the existing ColeFonts V4.1 installation

**Run only `COLEFONTS_V5_LIGUE1_SETUP.sql` in your existing Supabase project's SQL Editor before deploying.** It enables Ligue 1 as a new league-wide collection, and is safe to re-run: existing uploads, prices, club/country switches, admin users and storage policies are not changed. No new Vercel environment variables are needed.

1. In Supabase, open SQL Editor → New query. Paste the separate V5 SQL file and select Run.
2. Extract the source ZIP. In GitHub Desktop select your existing ColeFonts repository, then Repository → Show in Explorer. Copy the extracted contents into the repository root and replace matching files. Keep the existing .git folder and environment settings.
3. Review the changes, commit as “ColeFonts V5 dressing rooms and Ligue 1”, then Push origin. Wait for Vercel to show Ready.
4. Visit the homepage on desktop and phone. Verify club selection, auto-advance, swipe, pause/resume and the Ligue 1 link. From /#admin, check that Ligue 1 / League-wide is available.
5. If you have not performed the V4.1 preview watermark refresh previously, use Admin → Font catalogue → Refresh all preview watermarks when prompted. A refresh is not required merely for the V5 hero update.

For a new, empty Supabase project only, use SUPABASE_SETUP.sql, which now includes V5, and configure the admin account. Do not replay setup SQL on your existing installation.

## Homepage and catalogue

- Red/white color identity, a light football-caught-in-goal-net header backdrop and existing sliding glass menu.
- Seven approved dressing-room illustrations: Arsenal (COLE 27), Barcelona (LAMINE YAMAL 10), Bayern Munich (KANE 9), Inter Milan (LAUTARO MARTÍNEZ 10), PSG (DEMBÉLÉ 10), Al Nassr (RONALDO 7), and Inter Miami (MESSI 10). Each has home, away and third kits. The carousel advances the active kit every five seconds, loops, supports club buttons, kit selectors and pause/play. Mobile swipes one jersey at a time; desktop keeps all three jerseys of the same club together, highlights the active kit and slides to the next room every 15 seconds. It starts paused when reduced motion is enabled. All seven images are local WebP files. These edited mockups are based on supplied dressing-room references; the kit/font likenesses are illustrative, not verified official releases.
- Ligue 1 has its own catalogue category, league-wide upload/admin visibility option and navigation logo. Club-specific PSG typography remains under Club Fonts / France / Paris Saint-Germain. Ligue 1 logo source: https://commons.wikimedia.org/wiki/File:Logo_Ligue_1_2024.jpg (Ligue 1; Wikimedia Commons identifies this simple logo as PD-textlogo; trademark rights may still apply).
- Automatic A–Z and 0–9 specimens: actual supported glyphs rendered from TTF, OTF, WOFF and WOFF2 files (maximum 10 MB). Missing characters are omitted instead of substituting another typeface. Two letter rows keep cards readable on mobile.
- One centered semi-transparent COLEFONTS wordmark is baked directly into the 720×450 raster PNG; there is no customer-facing custom preview text input, font-face loading of uploaded fonts, or high-resolution character sheet. Optional legacy artwork is retained in the private admin archive. The built-in examples are clearly marked samples and use the existing openly licensed demonstration fonts, not uploaded commercial fonts.
- All league, club, country and World Cup collections, year search, visibility controls, user/admin sign-in and upload functionality are preserved.
- Under Admin → Collections, change the default background and lettering colors; under Font catalogue, override colors when creating or regenerating an individual image.

## Storage and protection

The V4 migration makes `font-covers` private (older, unwatermarked covers and images) and creates the private `font-previews-v4` bucket. Only registered release-version-4 raster images linked to published fonts in visible collections may be signed for anonymous/customer viewing. Approved collection crests can still be signed. The storefront refreshes signed preview URLs; they expire after ten minutes. Preview protection is a deterrent, not a guarantee against screenshots, tracing, cropping, or removal using image editing. Files downloaded or cached while old public URLs were active cannot be recalled. Legacy artwork is intentionally not displayed on the public font page.

The `font-files` bucket remains private. Original premium uploads cannot be read by anonymous or ordinary authenticated accounts; visible published free fonts may still be downloaded intentionally. Existing premium checkout is a demonstration only. No payment collection or automatic paid-font delivery is enabled by this design update. A payment provider with verified server-side purchase entitlement must be implemented before selling paid downloads.

Only upload fonts and imagery you have permission to distribute. ColeFonts is not claiming affiliation with Arsenal, adidas or league organizations.

## Development
```
npm ci
npm run dev
npm run build
```
Vercel framework: Vite; output directory: dist. Use the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables. Never put a service-role/secret key in a VITE variable. This archive does not contain .env, credentials, node_modules, dist, .git or Bolt metadata.

## Verification

V5 passed the TypeScript/Vite production build and static configuration, image and migration consistency tests (see TESTS.md). Browser runtime testing could not be completed because this workspace lacks a runnable Chromium binary. SQL was prepared but not executed against production or a local PostgreSQL instance. No Supabase production or Vercel deployment changes were made.
