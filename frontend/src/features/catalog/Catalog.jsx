import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Clock3, Search, X } from 'lucide-react'
import { PhotoReveal } from '../home/PhotoReveal'
import { courses, formatPrice } from './courses'

const initialFilters = { search: '', level: '', price: '' }

function CourseCard({ course, onOpen, t }) {
  const [showTopics, setShowTopics] = useState(false)

  return (
    <article
      className="course-card"
      onPointerEnter={course.hoverTopics ? (event) => setShowTopics(event.pointerType === 'mouse') : undefined}
      onPointerLeave={course.hoverTopics ? () => setShowTopics(false) : undefined}
    >
      <PhotoReveal className="course-photo" label={t('{title} photograph', { title: course.title })} t={t}>
        <span className="course-art" style={{ backgroundPosition: course.imagePosition }} />
      </PhotoReveal>
      {showTopics && (
        <ul className="course-hover-topics" aria-label={t('MEAN Stack technologies')}>
          {course.hoverTopics.map((topic) => <li key={topic}>{topic}</li>)}
        </ul>
      )}
      <div className="card-content">
        <p className="card-category">{t(course.category)}</p>
        <h3 lang="en">{course.title}</h3>
        <p className="card-description">{t(course.description)}</p>
        <div className="course-meta">
          <span>{t(course.level)}</span>
          <span><Clock3 size={15} aria-hidden="true" /> {t('{hours} hours', { hours: course.hours })}</span>
        </div>
        <div className="card-footer">
          <strong>{formatPrice(course.price, t('Free'))}</strong>
          <button className="text-button" type="button" onClick={() => onOpen(course)} aria-label={t('View course: {title}', { title: course.title })}>
            {t('View course')} <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  )
}

export function CourseDialog({ course, onClose, onRegister, t }) {
  const dialog = useRef(null)

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  function closeDialog() {
    dialog.current.close()
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      className="course-dialog"
      aria-labelledby="course-title"
      onCancel={(event) => {
        event.preventDefault()
        closeDialog()
      }}
    >
      <div className="dialog-inner">
        <button className="dialog-close" type="button" onClick={closeDialog} aria-label={t('Close course details')}>
          <X size={23} aria-hidden="true" />
        </button>
        <p className="card-category">{t(course.category)}</p>
        <h2 id="course-title" lang="en">{course.title}</h2>
        <p>{t(course.description)}</p>
        <div className="course-meta">
          <span>{t(course.level)}</span>
          <span><Clock3 size={15} aria-hidden="true" /> {t('{hours} hours', { hours: course.hours })}</span>
        </div>
        <h3>{t('What you’ll build')}</h3>
        <p>{t(course.outcome)}</p>
        <h3>{t('Prerequisites')}</h3>
        <p>{t(course.prerequisites)}</p>
        <h3>{t('Curriculum')}</h3>
        <ol>{course.curriculum.map((item) => <li key={item}>{t(item)}</li>)}</ol>
        <div className="dialog-footer">
          <strong>{formatPrice(course.price, t('Free'))}</strong>
          <button className="button button-dark" type="button" onClick={() => {
            closeDialog()
            onRegister(course.id)
          }}>
            {t('Go to registration')} <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  )
}

export function Catalog({ onOpenCourse, t }) {
  const [filters, setFilters] = useState(initialFilters)
  const searchInput = useRef(null)
  const query = filters.search.trim().toLowerCase()
  const matchingCourses = courses.filter((course) => {
    const matchesSearch = `${course.title} ${course.description} ${t(course.description)}`.toLowerCase().includes(query)
    const matchesLevel = !filters.level || course.level === filters.level
    const matchesPrice = !filters.price || (course.price === 0 ? 'free' : 'paid') === filters.price

    return matchesSearch && matchesLevel && matchesPrice
  })

  function updateFilter(event) {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  function clearFilters() {
    setFilters(initialFilters)
    searchInput.current.focus()
  }

  return (
    <section className="catalog shell" id="courses" aria-labelledby="courses-title">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow"><span /> {t('THE COURSE CATALOG')}</p>
          <h2 id="courses-title" tabIndex={-1}>{t('Explore courses.')}</h2>
        </div>
        <p>{t('Start with the fundamentals or take on a full-stack project. Find a course that fits where you are.')}</p>
      </div>

      <div className="catalog-filters">
        <label className="search-field">
          <span className="sr-only">{t('Search courses')}</span>
          <Search size={20} aria-hidden="true" />
          <input ref={searchInput} type="search" name="search" placeholder={t('Search courses')} value={filters.search} onChange={updateFilter} />
        </label>
        <label>
          <span className="sr-only">{t('Course level')}</span>
          <select name="level" value={filters.level} onChange={updateFilter}>
            <option value="">{t('All levels')}</option>
            <option value="Beginner">{t('Beginner')}</option>
            <option value="Intermediate">{t('Intermediate')}</option>
          </select>
        </label>
        <label>
          <span className="sr-only">{t('Course price')}</span>
          <select name="price" value={filters.price} onChange={updateFilter}>
            <option value="">{t('All prices')}</option>
            <option value="free">{t('Free')}</option>
            <option value="paid">{t('Paid')}</option>
          </select>
        </label>
      </div>

      <p className="results-count" role="status">{t(matchingCourses.length === 1 ? '{count} course' : '{count} courses', { count: matchingCourses.length })}</p>
      {matchingCourses.length ? (
        <div className="course-grid">
          {matchingCourses.map((course) => <CourseCard key={course.id} course={course} onOpen={onOpenCourse} t={t} />)}
        </div>
      ) : (
        <div className="empty-state">
          <h3>{t('No courses match your search.')}</h3>
          <p>{t('Clear your filters to see the full course catalog.')}</p>
          <button className="button button-dark" type="button" onClick={clearFilters}>{t('Clear filters')}</button>
        </div>
      )}
    </section>
  )
}
