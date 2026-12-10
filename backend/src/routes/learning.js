import { Router } from 'express'
import { addStudentCourse, assignToStudent, listCourseOptions, listStudentAssignments } from '../data/learning.js'
import { accountEmail } from '../services/accountSecurity.js'

export const learningRouter = Router()

learningRouter.use('/student', (request, response, next) => {
  if (request.account.role !== 'student') return response.status(403).json({ message: 'This page is for students.' })
  return next()
})

learningRouter.get('/student/courses', async (request, response) => {
  return response.json(await listCourseOptions(request.account.id))
})

learningRouter.post('/student/courses', async (request, response) => {
  const courseId = request.body?.courseId
  if (typeof courseId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(courseId)) {
    return response.status(400).json({ message: 'Choose a course.' })
  }
  if (!(await addStudentCourse(request.account.id, courseId))) {
    return response.status(404).json({ message: 'This course is unavailable.' })
  }
  return response.status(204).end()
})

learningRouter.get('/student/assignments', async (request, response) => {
  return response.json(await listStudentAssignments(request.account.id))
})

learningRouter.post('/faculty/assignments', async (request, response) => {
  if (request.account.role !== 'faculty') return response.status(403).json({ message: 'This action is for faculty.' })
  const email = accountEmail(request.body?.email)
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : ''
  const instructions = typeof request.body?.instructions === 'string' ? request.body.instructions.trim() : ''
  const requestId = request.body?.requestId
  if (!email || !title || title.length > 120 || !instructions || instructions.length > 2000
    || title.includes('\0') || instructions.includes('\0')
    || typeof requestId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) {
    return response.status(400).json({ message: 'Enter a student email, an assignment title, and instructions.' })
  }
  if (!(await assignToStudent(request.account.id, { email, title, instructions, requestId }))) {
    return response.status(404).json({ message: 'No active student account matches this email.' })
  }
  return response.status(201).json({ message: 'Assignment sent.' })
})
