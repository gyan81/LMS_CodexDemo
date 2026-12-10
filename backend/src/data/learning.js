import { pool } from './pool.js'

export async function listSignupCourses() {
  const { rows } = await pool.query('SELECT id, title FROM public.lms_course_options ORDER BY title')
  return rows
}

export async function listCourseOptions(studentId) {
  const { rows } = await pool.query(
    `SELECT course.id, course.title, saved.course_id IS NOT NULL AS added
     FROM public.lms_course_options AS course
     LEFT JOIN public.lms_student_courses AS saved ON saved.course_id = course.id AND saved.student_id = $1
     ORDER BY course.title`,
    [studentId],
  )
  return rows
}

export async function addStudentCourse(studentId, courseId) {
  const { rowCount } = await pool.query(
    `WITH course_option AS (
       SELECT id FROM public.lms_course_options WHERE id = $2
     ), saved AS (
       INSERT INTO public.lms_student_courses (student_id, course_id)
       SELECT $1, id FROM course_option
       ON CONFLICT DO NOTHING
     )
     SELECT id FROM course_option`,
    [studentId, courseId],
  )
  return rowCount === 1
}

export async function listStudentAssignments(studentId) {
  const { rows } = await pool.query(
    `SELECT id, title, instructions, assigned_at AS "assignedAt"
     FROM public.lms_assignments WHERE student_id = $1 ORDER BY id DESC`,
    [studentId],
  )
  return rows
}

export async function assignToStudent(facultyId, { email, title, instructions, requestId }) {
  const { rowCount } = await pool.query(
    `WITH student AS (
       SELECT id FROM public.lms_accounts WHERE email = $2 AND role = 'student'
     ), assigned AS (
       INSERT INTO public.lms_assignments (student_id, faculty_id, title, instructions, request_id)
       SELECT id, $1, $3, $4, $5 FROM student
       ON CONFLICT (faculty_id, request_id) DO NOTHING
     )
     SELECT id FROM student`,
    [facultyId, email, title, instructions, requestId],
  )
  return rowCount === 1
}
