import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowRight, ArrowUp, ArrowUpRight, BookOpen, ChartNoAxesColumn, Clock3, Layers3, Menu, X } from 'lucide-react'
import { AccountForm } from './features/account/AccountForms'
import { AccountDashboard } from './features/account/Dashboards'
import { dashboardPaths } from './features/account/accountApi'
import { Catalog, CourseDialog } from './features/catalog/Catalog'
import { courses } from './features/catalog/courses'
import { EnrollmentDashboard } from './features/dashboard/EnrollmentDashboard'
import { LmsChatbot } from './features/lmsChat/LmsChatbot'
import { ExternalData } from './features/externalData/ExternalData'
import { ContactForm } from './features/forms/PreviewForms'
import { RegistrationForm } from './features/forms/RegistrationForm'
import { CourseCarousel } from './features/home/CourseCarousel'
import { PhotoReveal } from './features/home/PhotoReveal'
import { LanguageSelector } from './features/home/LanguageSelector'
import { useHomepageLanguage } from './features/home/useHomepageLanguage'
import { Recommendation } from './features/recommendation/Recommendation'
import { LearningRules } from './features/rules/LearningRules'
import './App.css'
import './features/account/Account.css'

const sections = [
  ['home', 'Home'],
  ['courses', 'Courses'],
  ['recommendation', 'Recommendation'],
  ['registration', 'Registration'],
  ['external-data', 'External Data'],
  ['rules', 'Rules'],
  ['contact', 'Contact Us'],
]

function subscribeToLocation(onChange) {
  window.addEventListener('hashchange', onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    window.removeEventListener('hashchange', onChange)
    window.removeEventListener('popstate', onChange)
  }
}

function getLocation() {
  return window.location.pathname + window.location.hash
}

function navigateTo(destination) {
  destination = new URL(destination, window.location.href).href
  if (destination !== window.location.href) {
    window.history.pushState(null, '', destination)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
}

function navigatePage(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  navigateTo(event.currentTarget.href)
}

function Brand({ homePath, onNavigateHome, t }) {
  return (
    <a className="brand" href={`${homePath}#home`} onClick={onNavigateHome} aria-label={t('Fieldwork home')}>
      <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
      fieldwork<span className="brand-dot">.</span>
    </a>
  )
}

function SiteHeader({ homePath, currentSection, standalonePage, signInPage, translation, homepage }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuToggle = useRef(null)
  const { t } = translation

  function closeMenuOnEscape(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuToggle.current.focus()
    }
  }

  function followLink(event) {
    if (menuOpen && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      menuToggle.current.focus({ preventScroll: true })
      setMenuOpen(false)
    }
    if (event.currentTarget.href !== window.location.href) navigatePage(event)
  }

  return (
    <header className="site-header" id="home" onKeyDown={closeMenuOnEscape}>
      <div className="shell header-inner">
        <Brand homePath={homePath} onNavigateHome={followLink} t={t} />
        <button
          className="site-menu-toggle"
          type="button"
          ref={menuToggle}
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          {t('Menu')}
        </button>
        {homepage && <LanguageSelector translation={translation} />}
        <nav id="site-navigation" className={menuOpen ? 'is-open' : undefined} aria-label={t('Main navigation')}>
          {sections.map(([id, label]) => (
            <a
              key={id}
              href={`${homePath}#${id}`}
              onClick={followLink}
              aria-current={id === currentSection ? (standalonePage ? 'page' : 'location') : undefined}
            >
              {t(label)}
            </a>
          ))}
          <a className="nav-signin" href="/signin" onClick={followLink} aria-current={signInPage ? 'page' : undefined}>{t('SignIn')}</a>
        </nav>
        <a className="header-action" href={`${homePath}#courses`} onClick={followLink}>{t('Explore courses')} <ArrowUpRight size={17} aria-hidden="true" /></a>
      </div>
    </header>
  )
}

export default function App() {
  const [selectedCourse, setSelectedCourse] = useState('')
  const [openCourse, setOpenCourse] = useState(null)
  const location = useSyncExternalStore(subscribeToLocation, getLocation)
  const [pathname, section = ''] = location.split('#')
  const dashboardPage = pathname === '/dashboard' || pathname === '/dashboard/'
  const accountPath = pathname.replace(/\/$/, '')
  const oldChatPage = accountPath === '/document-chat'
  const signInPage = accountPath === '/signin' || accountPath === '/signin/new'
  const dashboardRole = Object.keys(dashboardPaths).find((role) => dashboardPaths[role] === accountPath)
  const accountPage = signInPage || Boolean(dashboardRole)
  const currentSection = accountPage ? 'account-title' : dashboardPage ? 'dashboard-title' : section
  const standalonePage = accountPage || dashboardPage || currentSection === 'external-data' || currentSection === 'recommendation'
  const currentAnchor = `#${currentSection}`
  const homePath = dashboardPage || accountPage ? '/' : ''
  const onNavigateHome = homePath ? navigatePage : undefined
  const homepage = pathname === '/' && !standalonePage
  const translation = useHomepageLanguage(homepage)
  const { language, t } = translation
  const homepageTitle = t('Learning Portal')

  useLayoutEffect(() => {
    document.documentElement.lang = language
  }, [language])

  useLayoutEffect(() => {
    if (oldChatPage) {
      window.history.replaceState(null, '', '/#chatbot')
      window.dispatchEvent(new PopStateEvent('popstate'))
      return
    }
    const target = document.getElementById(currentSection)
    if (standalonePage) {
      window.scrollTo(0, 0)
      target?.focus({ preventScroll: true })
    } else if (target) {
      target.scrollIntoView()
      document.getElementById(`${currentSection}-title`)?.focus({ preventScroll: true })
    }
    if (accountPage && target) {
      document.title = `${target.textContent} | Fieldwork`
    } else if (dashboardPage) {
      document.title = 'Course Enrollment Dashboard | Fieldwork'
    } else if (!homepage) {
      document.title = currentSection === 'recommendation' ? 'Recommendation | Fieldwork' : 'Fieldwork | Learning Portal'
    }
  }, [accountPage, accountPath, currentSection, dashboardPage, homepage, oldChatPage, standalonePage])

  useLayoutEffect(() => {
    if (homepage) document.title = `Fieldwork | ${homepageTitle}`
  }, [homepage, homepageTitle])

  function startRegistration(course) {
    setSelectedCourse(course)
    window.location.hash = 'registration'
    document.getElementById('registration-title').focus()
  }

  return (
    <>
      <a className="skip-link" href={standalonePage ? currentAnchor : '#main'}>{t('Skip to content')}</a>
      <SiteHeader homePath={homePath} currentSection={currentSection} standalonePage={standalonePage} signInPage={signInPage} translation={translation} homepage={homepage} />

      <main id="main" tabIndex={-1}>
        <div hidden={standalonePage}>
          <section className="hero" aria-labelledby="home-title">
            <div className="shell hero-inner">
              <div className="hero-copy">
                <p className="eyebrow"><span /> {t('THE LEARNING PORTAL')}</p>
                <h1 id="home-title" tabIndex={-1}>{t('Learn by')}<br /><em>{t('building.')}</em></h1>
                <p className="hero-description">{t('Build practical tech skills with self-paced courses in web development, programming, and data.')}</p>
                <a className="button button-accent" href="#courses">{t('Explore courses')} <ArrowRight size={19} aria-hidden="true" /></a>
              </div>
              <PhotoReveal className="hero-photo" label={t('learner working at a laptop')} t={t}>
                <img src={`${import.meta.env.BASE_URL}images/learner.jpg`} alt="" width="1536" height="1024" fetchPriority="high" />
              </PhotoReveal>
            </div>
          </section>

          <div className="course-facts">
            <ul className="shell facts-inner">
              <li><BookOpen size={20} aria-hidden="true" /> {t('{count} courses', { count: courses.length })}</li>
              <li><Clock3 size={20} aria-hidden="true" /> {t('Self-paced learning')}</li>
              <li><Layers3 size={20} aria-hidden="true" /> {t('Beginner to intermediate')}</li>
            </ul>
          </div>

          <CourseCarousel canRotate={!standalonePage && !openCourse} onOpenCourse={setOpenCourse} t={t} />
          <Catalog onOpenCourse={setOpenCourse} t={t} />
          <LearningRules t={t} />

          <section className="next-steps" aria-label={t('Registration and support')}>
            <div className="shell next-steps-inner">
              <div className="form-panel registration-panel" id="registration">
                <p className="eyebrow"><span /> {t('GET STARTED')}</p>
                <h2 id="registration-title" tabIndex={-1}>{t('Registration')}</h2>
                <p>{t('Submit your details and the course you’re interested in.')}</p>
                <RegistrationForm selectedCourse={selectedCourse} onCourseChange={setSelectedCourse} t={t} />
              </div>
              <div className="form-panel" id="contact">
                <p className="eyebrow"><span /> {t('LEARNER SUPPORT')}</p>
                <h2 id="contact-title" tabIndex={-1}>{t('Contact Us')}</h2>
                <p>{t('Have a question about a course or registration? Preview the support form here.')}</p>
                <ContactForm t={t} />
              </div>
            </div>
          </section>
          {openCourse && <CourseDialog course={openCourse} onClose={() => setOpenCourse(null)} onRegister={startRegistration} t={t} />}
        </div>
        {currentSection === 'external-data' && <ExternalData />}
        {currentSection === 'recommendation' && <Recommendation />}
        {dashboardPage && <EnrollmentDashboard />}
        {signInPage && <AccountForm key={accountPath} activating={accountPath === '/signin/new'} navigate={navigateTo} onNavigate={navigatePage} />}
        {dashboardRole && <AccountDashboard key={dashboardRole} role={dashboardRole} navigate={navigateTo} onNavigate={navigatePage} />}
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <Brand homePath={homePath} onNavigateHome={onNavigateHome} t={t} />
          <nav className="footer-links" aria-label={t('Footer navigation')}>
            <a className="top-link" href="/dashboard" onClick={navigatePage} aria-current={dashboardPage ? 'page' : undefined}>
              <ChartNoAxesColumn size={17} aria-hidden="true" /> {t('Course Enrollment Dashboard')}
            </a>
            <a className="top-link" href={standalonePage ? currentAnchor : '#home'}>{t('Back to top')} <ArrowUp size={18} aria-hidden="true" /></a>
          </nav>
        </div>
      </footer>
      {!standalonePage && (pathname === '/' || oldChatPage) && <LmsChatbot initiallyOpen={oldChatPage || section === 'chatbot'} t={t} />}
    </>
  )
}
