BEGIN;

CREATE TABLE public.lms_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('student', 'faculty', 'admin'))
);

CREATE TABLE public.lms_account_invites (
  email varchar(254) PRIMARY KEY CHECK (email = lower(email)),
  role text NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE public.lms_sessions (
  token_hash text PRIMARY KEY,
  account_id bigint NOT NULL REFERENCES public.lms_accounts ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE INDEX lms_sessions_expiry ON public.lms_sessions (expires_at);
CREATE INDEX lms_sessions_account ON public.lms_sessions (account_id);

CREATE TABLE public.lms_course_options (
  id text PRIMARY KEY,
  title text NOT NULL
);

INSERT INTO public.lms_course_options (id, title) VALUES
  ('web-development-foundations', 'Web Development Foundations'),
  ('javascript-essentials', 'JavaScript Essentials'),
  ('react-fundamentals', 'React Fundamentals'),
  ('rest-apis', 'REST APIs with Node.js & Express'),
  ('sql-for-developers', 'SQL for Application Developers'),
  ('full-stack-capstone', 'Full-Stack Capstone with React & Node.js'),
  ('mean-stack', 'MEAN STACK'),
  ('mern-stack', 'MERN STACK'),
  ('full-stack', 'FULL STACK'),
  ('llm', 'LLM');

CREATE TABLE public.lms_student_courses (
  student_id bigint NOT NULL REFERENCES public.lms_accounts ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES public.lms_course_options,
  PRIMARY KEY (student_id, course_id)
);

CREATE TABLE public.lms_assignments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES public.lms_accounts,
  faculty_id bigint NOT NULL REFERENCES public.lms_accounts,
  request_id uuid NOT NULL,
  title varchar(120) NOT NULL CHECK (btrim(title) <> ''),
  instructions varchar(2000) NOT NULL CHECK (btrim(instructions) <> ''),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (faculty_id, request_id)
);

CREATE INDEX lms_assignments_student_order ON public.lms_assignments (student_id, id DESC);

COMMIT;
