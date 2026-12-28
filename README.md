# ColeFonts — V2.1 leagues, countries and collection visibility

This is the updated source of your existing Vite + React + TypeScript + Supabase project, not a new unrelated site.

## 1. Supabase (required before deploying)

1. Use the existing ColeFonts Supabase project (do not create a second database).
2. Back up the database and storage first. Open **SQL Editor → New query**.
3. Paste and run the entire contents of `SUPABASE_SETUP.sql` as one query. It creates the new catalogue and buckets, preserves existing jersey records, and removes the old anonymous upload/update/delete permissions. It is safe to re-run on this project's original schema. If you already completed the V2 setup, run only `supabase/migrations/20261228000200_collection_visibility.sql` (provided separately as the V2.1 upgrade). Otherwise run the entire full setup. Both preserve existing database records and visibility choices. The V2.1 migration widens allowed league and season values and adds the collection visibility rules.
4. Open **Authentication → Users**. Create your own email/password admin user if it does not exist, and make sure its email is confirmed. Never enable public admin registration.
5. Copy that user's UUID from Authentication. In SQL Editor, run this after replacing the example with your actual UUID:

   ```sql
   INSERT INTO public.colefonts_admins (user_id)
   VALUES ('YOUR-AUTH-USER-UUID'::uuid)
   ON CONFLICT (user_id) DO NOTHING;
   ```

   Do not put your password, secret API key or service-role key into a source file. Only accounts explicitly listed in colefonts_admins may manage fonts and jersey photos.

## 2. GitHub and Vercel

- Keep the existing repository. Extract this ZIP, copy all files and folders into the root of your repository (not an extra nested folder). Overwrite the existing files where prompted. Commit and push the update to a new branch first, then merge after reviewing the Vercel Preview.
- Keep the existing Vercel project/environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Use your base project URL and public anon/publishable key. Never add a service-role/secret key to VITE_* variables.
- The ZIP deliberately excludes `.env`, node_modules, dist, the Bolt project memory folder and Git metadata. If the old repository tracks .env, run `git rm --cached .env` and commit that removal (keep your local file private). Existing Vercel environment variables are not changed by this source update.
- Vercel framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
- For local development, copy .env.example to .env and fill in the two variables; run `npm ci`, then `npm run dev`.
- The app uses hash navigation, so the admin route is your Vercel URL followed by `/#admin`. The previous deployment will not reflect the changes until the updated code is pushed and deployed.

## 3. Upload a font

1. Visit `/#admin` and sign in with the email/password you created in Supabase.
2. In **Font catalogue**, select a category (Premier League, LaLiga, Serie A, Bundesliga, Saudi Pro League, MLS, Country Fonts or Club Fonts), then a club or national team and year/season.
3. Enter the name, description and USD price (0 means free).
4. Upload your font file (TTF / OTF / WOFF / WOFF2, maximum 10 MB). Add a preview image (JPG, PNG or WebP maximum 5 MB; required for published paid fonts).
5. Save it as a draft or tick **Publish on storefront**. Published items appear in club and league collections and search, without editing the source code.
6. Edit existing uploads or unpublish them from the same dashboard. The previous jersey-photo management tab remains available for the eight built-in samples.
7. For a different era, select a year or season from the suggestions or type YYYY or YYYY/YY. Historic clubs are supported; the lists are browsing categories, not a verified current season roster. Choose the custom collection option to add names that are not listed.

## 4. Manage clubs and countries

1. Visit `/#admin` and open **Clubs & countries**.
2. Choose the category; search for a club or country by its name.
3. Use the visible/hidden switch. Hidden collections disappear from public category directories, filters, search, product pages and new public file access. Your font records, original publish flags and files are retained; enable the category again to restore previously published items.
4. Use **Show all / Hide all** (with confirmation) to change the selected category in bulk, or add a custom collection. Only authorized admins may make changes.
5. Public browsers refresh catalogue visibility on navigation, window focus and periodically (30 seconds while visible). Previously issued free-file signed links can remain valid for up to two minutes; public cover image URLs and bundled sample font files are not private.
6. The 254 Country Fonts entries include 249 ISO countries and territories, plus England, Scotland, Wales, Northern Ireland and Kosovo. This is a worldwide browsing list, not a list of FIFA membership. All are initially enabled and can be hidden.

## What is included

- Original branded stadium hero artwork, dark navy header and bright, high-contrast catalogue.
- Responsive layouts, dedicated Premier League (26 clubs), LaLiga (29 clubs), Serie A (28 clubs), Bundesliga (26 clubs), Saudi Pro League (23 clubs), MLS (30 clubs), and 254 Country Fonts collections, plus league-wide and custom collections.
- Font search by name, league, club and year/season; league, club, season and price filters.
- Supabase-backed product catalogue, draft/publish workflow, editing and unpublishing; actual font and image uploads.
- Secure admin email/password sign-in and RLS. Private font-files bucket: published free files may be served by short-lived signed links; paid font files stay private.
- Free uploaded font preview in the browser when the font file loads correctly. Premium previews use a cover image so the original file is not exposed.
- Preserved local cart, existing jersey sample images, and built-in typefaces. The built-in entries are labelled samples, not official team font releases.

## Launch limitations and checks

- Payments and automatic licence delivery are **not implemented** in this version. The cart/checkout is a preview; no real orders or payments are taken. Newsletter and contact forms are still demonstrations. Only distribute fonts and images for which you hold the required permissions.
- The SQL migration has not been applied to your live Supabase project. Verify on a preview environment before launch: sign in as authorized admin, upload a real test font, publish it, search by club and year, download the free font, then unpublish it. Check a non-admin account cannot access the dashboard or modify data; a paid source file must not be publicly downloadable.
- Local production build and browser smoke checks passed using mocked Supabase responses. The SQL migration was executed in a local PostgreSQL-compatible PGlite instance with simulated Supabase roles and storage metadata. The live Supabase project has not been accessed or modified. See TESTS.md for details.
