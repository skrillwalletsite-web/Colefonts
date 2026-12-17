/*
# Create jerseys table and storage bucket for admin-uploaded kit photos

1. New Tables
- `jerseys`: one row per uploaded jersey photo.
  - `id` (uuid, primary key)
  - `font_id` (integer, not null) — matches the font id in the app catalog (0-7)
  - `club` (text, not null) — e.g. "Arsenal"
  - `season` (text, not null) — e.g. "2026/27 home kit"
  - `image_path` (text, not null) — path of the photo inside the `jerseys` storage bucket
  - `created_at` (timestamptz, default now())
2. Storage
- Create a public storage bucket `jerseys` for kit photos.
3. Security
- Enable RLS on `jerseys`.
- The storefront has no sign-in, so this is a single-tenant app: all access runs as `anon`.
  Public read of jerseys; anonymous insert/update/delete is required because the admin
  dashboard runs without authentication (documented single-tenant choice, not a shortcut).
- Grant SELECT, INSERT, UPDATE, DELETE on `jerseys` to anon + authenticated.
- Storage policies: public read on the bucket; anon can upload, update and delete objects
  (needed for the unauthenticated admin dashboard to manage photos).
4. Notes
- Only one jersey per font is shown in the UI; the admin page replaces the row per font.
*/

CREATE TABLE IF NOT EXISTS jerseys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  font_id integer NOT NULL,
  club text NOT NULL,
  season text NOT NULL,
  image_path text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE jerseys ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON jerseys TO anon, authenticated;

DROP POLICY IF EXISTS "Public read jerseys" ON jerseys;
CREATE POLICY "Public read jerseys"
ON jerseys FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admin insert jerseys" ON jerseys;
CREATE POLICY "Admin insert jerseys"
ON jerseys FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Admin update jerseys" ON jerseys;
CREATE POLICY "Admin update jerseys"
ON jerseys FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Admin delete jerseys" ON jerseys;
CREATE POLICY "Admin delete jerseys"
ON jerseys FOR DELETE
TO anon, authenticated
USING (true);

-- Storage bucket for jersey photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('jerseys', 'jerseys', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read jersey images" ON storage.objects;
CREATE POLICY "Public read jersey images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin upload jersey images" ON storage.objects;
CREATE POLICY "Admin upload jersey images"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin update jersey images" ON storage.objects;
CREATE POLICY "Admin update jersey images"
ON storage.objects FOR UPDATE
TO anon, authenticated
USING (bucket_id = 'jerseys')
WITH CHECK (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin delete jersey images" ON storage.objects;
CREATE POLICY "Admin delete jersey images"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'jerseys');
