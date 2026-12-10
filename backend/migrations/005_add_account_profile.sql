BEGIN;

ALTER TABLE public.lms_accounts
  ADD COLUMN full_name varchar(120) CHECK (full_name IS NULL OR btrim(full_name) <> ''),
  ADD COLUMN preferred_course_id text REFERENCES public.lms_course_options ON DELETE SET NULL,
  ADD COLUMN remarks varchar(500) NOT NULL DEFAULT '';

COMMIT;
