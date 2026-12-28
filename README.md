# ColeFonts V4 — red & white, Arsenal 26/27, protected font specimens

This is a complete source update for the existing ColeFonts Vite + React + Supabase site. It is not a new project. Keep the current GitHub repository, Vercel project, environment variables and Supabase database.

## Install in this order

1. Back up the existing Supabase database and storage. In the same ColeFonts Supabase project, open **SQL Editor → New query**, paste the entire `COLEFONTS_V4_SETUP.sql` and click **Run**. This file includes the World Cup, club-directory and preview-default migrations for earlier V2.1 installs, as well as V4. It is safe to rerun on the existing V2.1+ database. No records, original fonts, prices, admin accounts or visibility switches are deleted.
2. Extract the update ZIP. In GitHub Desktop, select your existing **Colefonts** repository and choose **Repository → Show in Explorer**. Copy all extracted files and folders into that repository root (not an extra nested folder), replacing matching files. Do not delete the existing `.git` folder, local environment files, or other unrelated content.
3. Commit the changes (e.g. “ColeFonts V4 protected previews”), click **Push origin**, and wait for the existing Vercel deployment to show Ready. No new Vercel environment variables are required.
4. Visit your site followed by `/#admin`, sign in with your current admin account, and open **Font catalogue**. If existing fonts need protection, click **Generate all protected previews**. Wait for the process to finish and review any errors. This generates images from the stored original fonts; there is no need to upload them again. You may also edit an individual font, click **Generate from stored font**, and save.
5. In a signed-out/private browser window, verify the homepage, search, catalogue, mobile carousel, collection visibility and an uploaded font's detail page. An old preview is deliberately hidden until the V4 protected image exists.

The existing site may briefly show unavailable old covers between running the SQL and deploying the new code. This is intentional so unwatermarked artwork is not kept public.

**For a brand-new, empty Supabase project only:** use `SUPABASE_SETUP.sql` instead, then create an authorized Auth user and add their UUID to `public.colefonts_admins` with the SQL Editor. Existing users should not create a new database or rerun the full base setup.

## Homepage and catalogue

- Red/white color identity and existing sliding glass menu.
- Arsenal 2026/27 home, away and third kit illustrations with COLE 27; home illustrates Premier League lettering, away and third illustrative European lettering. Desktop displays all three, mobile users can swipe or use the three selectors. The images are AI-generated interpretations based on kit references, not exact authenticated official namesets.
- Automatic A–Z and 0–9 specimens: actual supported glyphs rendered from TTF, OTF, WOFF and WOFF2 files (maximum 10 MB). Missing characters are omitted instead of substituting another typeface. Two letter rows keep cards readable on mobile.
- Repeated diagonal COLEFONTS lettering is baked directly into the 720×450 raster PNG; there is no customer-facing custom preview text input, font-face loading of uploaded fonts, or high-resolution character sheet. Optional legacy artwork is retained in the private admin archive. The built-in examples are clearly marked samples and use the existing openly licensed demonstration fonts, not uploaded commercial fonts.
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
Local checks included a production build, raster generation from all eight bundled fonts, a Chromium browser check using mocked Supabase endpoints, and PostgreSQL-compatible local RLS/migration replay tests. Production Supabase and Vercel were not accessed or changed. A live smoke test using your actual admin account and a test uploaded font is still necessary; do not assume the production configuration is correct until verified.
