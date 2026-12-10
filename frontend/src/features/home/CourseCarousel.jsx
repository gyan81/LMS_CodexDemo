import { useEffect, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Pause, Play } from 'lucide-react'
import { courses, formatPrice } from '../catalog/courses'
import { PhotoReveal } from './PhotoReveal'
import './CourseCarousel.css'

const featuredCourseIds = ['mean-stack', 'mern-stack', 'full-stack', 'llm']
const featuredCourses = featuredCourseIds.map((id) => courses.find((course) => course.id === id))
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const rotationDelay = 5000

function subscribeToReducedMotion(onChange) {
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches
}

export function CourseCarousel({ canRotate, onOpenCourse, t }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [rotationChoice, setRotationChoice] = useState(null)
  const [mouseOver, setMouseOver] = useState(false)
  const reducedMotion = useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion)
  const activeCourse = featuredCourses[activeIndex]
  const slideCount = featuredCourses.length
  const rotationEnabled = rotationChoice ?? !reducedMotion
  const rotating = canRotate && rotationEnabled && !mouseOver

  useEffect(() => {
    if (!rotating) return

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slideCount)
    }, rotationDelay)

    return () => window.clearInterval(timer)
  }, [rotating, slideCount])

  function moveSlide(offset) {
    setRotationChoice(false)
    setActiveIndex((index) => (index + offset + slideCount) % slideCount)
  }

  return (
    <section
      className="featured-courses shell"
      aria-labelledby="featured-courses-title"
      aria-roledescription={t('carousel')}
      onFocus={(event) => {
        if (event.target.matches(':focus-visible')) setRotationChoice(false)
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setMouseOver(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setMouseOver(false)
      }}
    >
      <div className="featured-heading">
        <h2 id="featured-courses-title">{t('Featured courses')}</h2>
        <div className="featured-arrows">
          <button
            className="featured-rotation"
            type="button"
            aria-label={t(rotationEnabled ? 'Pause automatic slide rotation' : 'Play automatic slide rotation')}
            aria-controls="featured-slide"
            onClick={() => setRotationChoice(!rotationEnabled)}
          >
            {rotationEnabled ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            {t(rotationEnabled ? 'Pause' : 'Play')}
          </button>
          <button type="button" aria-label={t('Previous course')} aria-controls="featured-slide" onClick={() => moveSlide(-1)}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label={t('Next course')} aria-controls="featured-slide" onClick={() => moveSlide(1)}>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live={rotating ? 'off' : 'polite'}>
        {t('{title}, slide {current} of {total}', { title: activeCourse.title, current: activeIndex + 1, total: slideCount })}
      </p>
      <div id="featured-slide">
        <div className="featured-slide" role="group" aria-roledescription={t('slide')} aria-label={t('{current} of {total}', { current: activeIndex + 1, total: slideCount })} key={activeCourse.id}>
          <div className="featured-copy">
            <p className="card-category">{t(activeCourse.category)}</p>
            <h3 lang="en">{activeCourse.title}</h3>
            <p className="featured-description">{t(activeCourse.description)}</p>
            <div className="course-meta">
              <span>{t(activeCourse.level)}</span>
              <span><Clock3 size={15} aria-hidden="true" /> {t('{hours} hours', { hours: activeCourse.hours })}</span>
              <span><strong>{formatPrice(activeCourse.price, t('Free'))}</strong></span>
            </div>
            <button className="button button-dark" type="button" onClick={() => onOpenCourse(activeCourse)}>
              {t('View course')} <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </div>
          <PhotoReveal className="featured-photo" label={t('featured {title} photograph', { title: activeCourse.title })} t={t}>
            <span className="course-art" style={{ backgroundPosition: activeCourse.imagePosition }} />
          </PhotoReveal>
        </div>
      </div>

      <div className="featured-picker" role="group" aria-label={t('Choose a featured course')}>
        {featuredCourses.map((course, index) => (
          <button
            key={course.id}
            type="button"
            aria-controls="featured-slide"
            aria-current={index === activeIndex ? 'true' : undefined}
            onClick={() => {
              setRotationChoice(false)
              setActiveIndex(index)
            }}
          >
            {course.title}
          </button>
        ))}
      </div>
    </section>
  )
}
