BEGIN;

-- Run as the database owner or an administrator. Set the login password separately.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lms_dashboard_reader') THEN
    CREATE ROLE lms_dashboard_reader LOGIN;
  END IF;
END
$$;

ALTER ROLE lms_dashboard_reader SET default_transaction_read_only = on;

CREATE SCHEMA IF NOT EXISTS lms_dashboard;

CREATE OR REPLACE VIEW lms_dashboard.admissions_counts WITH (security_barrier = true) AS
WITH normalized AS (
  SELECT id,
         lower(btrim(email)) AS learner,
         COALESCE(NULLIF(btrim(regexp_replace(course, '[[:space:]]+', ' ', 'g')), ''), 'Unknown') AS course,
         COALESCE(NULLIF(btrim(regexp_replace(location, '[[:space:]]+', ' ', 'g')), ''), 'Unknown') AS location
  FROM public.users
), registrations AS (
  SELECT DISTINCT ON (learner, course) course, location
  FROM normalized
  ORDER BY learner, course, id
)
SELECT CASE GROUPING(course) WHEN 0 THEN 'byCourse' ELSE 'byLocation' END AS dimension,
       COALESCE(course, location) AS name,
       COUNT(*) AS count
FROM registrations
GROUP BY GROUPING SETS ((course), (location));

REVOKE ALL ON SCHEMA lms_dashboard FROM PUBLIC;
REVOKE ALL ON lms_dashboard.admissions_counts FROM PUBLIC;
GRANT USAGE ON SCHEMA lms_dashboard TO lms_dashboard_reader;
GRANT SELECT ON lms_dashboard.admissions_counts TO lms_dashboard_reader;

COMMIT;
