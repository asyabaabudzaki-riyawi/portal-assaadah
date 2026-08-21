-- Non-destructive mapping: add auth_id (uuid) to public.users and map existing rows
-- Safe to run in Supabase SQL editor as an admin (Service Role not required for running SQL in Console)
-- Review before running. This does not alter primary keys or drop columns.

BEGIN;

-- 1) Add auth_id column if missing
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_id uuid;

-- 2) Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON public.users (auth_id);
-- unique index when not null (avoid duplicate mappings)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'idx_users_auth_id_unique'
  ) THEN
    BEGIN
      EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_auth_id_unique ON public.users(auth_id) WHERE auth_id IS NOT NULL';
    EXCEPTION WHEN others THEN
      -- ignore if cannot create unique index due to existing duplicates
      RAISE NOTICE 'Could not create unique index idx_users_auth_id_unique: %', SQLERRM;
    END;
  END IF;
END$$;

-- 3) Populate auth_id by matching common fields (email, username, nomor_wa)
-- This attempts best-effort matching; it will set auth_id where a clear match exists.
DO $$
BEGIN
  -- match by email if column exists
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'email') THEN
    UPDATE public.users
    SET auth_id = a.id
    FROM auth.users a
    WHERE public.users.email IS NOT NULL
      AND a.email IS NOT NULL
      AND public.users.email = a.email;
  END IF;

  -- match by username if column exists
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'username') THEN
    UPDATE public.users
    SET auth_id = a.id
    FROM auth.users a
    WHERE public.users.username IS NOT NULL
      AND (a.raw_user_meta_data ->> 'username') IS NOT NULL
      AND public.users.username = (a.raw_user_meta_data ->> 'username');
  END IF;

  -- match by nomor_wa if column exists
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'nomor_wa') THEN
    UPDATE public.users
    SET auth_id = a.id
    FROM auth.users a
    WHERE public.users.nomor_wa IS NOT NULL
      AND (a.raw_user_meta_data ->> 'nomor_wa') IS NOT NULL
      AND public.users.nomor_wa = (a.raw_user_meta_data ->> 'nomor_wa');
  END IF;
END$$;

-- 4) Create function + trigger to map newly created auth.users rows to existing public.users rows
CREATE OR REPLACE FUNCTION public.map_auth_user_to_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Match the existing profile using fields present in the current schema.
  UPDATE public.users
  SET auth_id = NEW.id
  WHERE nomor_wa IS NOT NULL
    AND regexp_replace(nomor_wa, '\D', '', 'g') =
        regexp_replace(coalesce(NEW.raw_user_meta_data ->> 'nomor_wa', ''), '\D', '', 'g');

  UPDATE public.users
  SET auth_id = NEW.id
  WHERE auth_id IS NULL
    AND nama IS NOT NULL
    AND nama = (NEW.raw_user_meta_data ->> 'nama');

  -- No INSERT performed here to keep non-destructive behavior; if you prefer to insert a profile automatically,
  -- consider adding an INSERT fallback but review carefully to avoid duplicates.

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_map ON auth.users;
CREATE TRIGGER on_auth_user_created_map
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE PROCEDURE public.map_auth_user_to_profile();

COMMIT;

-- Usage / verification steps (run after executing this SQL):
-- 1) In Supabase Console, go to SQL editor and run this script as an admin.
-- 2) Create a test auth user (via your API or Supabase Auth) whose email/username/nomor_wa matches an existing row in public.users.
-- 3) Check public.users: SELECT id, auth_id, email, username, nomor_wa FROM public.users WHERE auth_id IS NOT NULL ORDER BY created_at DESC LIMIT 20;
-- 4) If mapping didn't occur, inspect auth.users for the new row: SELECT id, email, raw_user_meta_data FROM auth.users ORDER BY created_at DESC LIMIT 5;
-- 5) If needed, manually update specific rows: UPDATE public.users SET auth_id = '<auth-uuid>' WHERE email = '...';

-- Notes:
-- * This script intentionally avoids changing primary key types or deleting columns.
-- * If your users table uses a bigint primary key or different auth-id column name, this script adds auth_id uuid to map auth.users' uuid.
-- * After verifying mapping works, you can update your application to prefer joining via users.auth_id = auth.users.id (safer than relying on numeric PK types).
