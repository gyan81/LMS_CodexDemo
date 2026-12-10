import { ArrowUpRight, Braces, Database, Layers3, Server, Sparkles, Terminal } from 'lucide-react'
import './Recommendation.css'

const octoverse = {
  title: 'GitHub Octoverse',
  url: 'https://blog.github.com/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/',
}

const developerSurvey = {
  title: 'Stack Overflow Developer Survey',
  url: 'https://survey.stackoverflow.co/2026/technology/data',
}

const topics = [
  {
    title: 'TypeScript',
    area: 'Programming languages',
    icon: Braces,
    value: '+3.62M',
    signal: 'monthly GitHub contributors from Sep 2025 to Sep 2026',
    description: 'Start by adding types to a JavaScript project and catching errors before it runs.',
    source: octoverse,
  },
  {
    title: 'AI-assisted coding',
    area: 'Developer tools',
    icon: Sparkles,
    value: '>40%',
    signal: 'of GitHub pull requests started with an agent in Sep 2026, up from 17% in March',
    description: 'Practice giving a coding agent a small task, then review and test the proposed changes.',
    source: octoverse,
  },
  {
    title: 'Python',
    area: 'Programming languages',
    icon: Terminal,
    value: '+3.23M',
    signal: 'monthly GitHub contributors from Sep 2025 to Sep 2026',
    description: 'Write a script to clean up a dataset or automate a repetitive task.',
    source: octoverse,
  },
  {
    title: 'FastAPI',
    area: 'Backend development',
    icon: Server,
    value: '18.5%',
    signal: 'reported use, up from 12.8% in the 2025 survey',
    description: 'Build a Python API with request validation and interactive documentation.',
    source: developerSurvey,
  },
  {
    title: 'PostgreSQL',
    area: 'Databases',
    icon: Database,
    value: '57.9%',
    signal: 'reported use, up from 55.6% in the 2025 survey',
    description: 'Model data for a small app and use joins to answer questions about it.',
    source: developerSurvey,
  },
  {
    title: 'SvelteKit',
    area: 'Frontend development',
    icon: Layers3,
    value: '6.2%',
    signal: 'reported use, up from 4.5% in the 2025 survey',
    description: 'Build a small web app with routes, server-loaded data, and an interactive form.',
    source: developerSurvey,
  },
]

export function Recommendation() {
  return (
    <>
      <header className="recommendation-hero">
        <div className="shell">
          <h1 id="recommendation" tabIndex={-1}>Recommendation</h1>
          <p>Explore what’s gaining momentum in software development and find a skill to try next.</p>
        </div>
      </header>

      <section className="recommendation-topics shell" aria-labelledby="trending-topics">
        <div className="recommendation-heading">
          <h2 id="trending-topics">Trending topics</h2>
          <p>2026 research snapshot</p>
        </div>
        <ul className="recommendation-grid" role="list">
          {topics.map(({ title, area, icon, value, signal, description, source }) => {
            const Icon = icon
            return (
              <li key={title} className="recommendation-topic">
                <div className="recommendation-category">
                  <Icon size={19} aria-hidden="true" />
                  <span>{area}</span>
                </div>
                <h3>{title}</h3>
                <p className="recommendation-signal"><strong>{value}</strong> {signal}</p>
                <p className="recommendation-description">{description}</p>
                <a className="recommendation-source" href={source.url}>
                  <span>{source.title}<span className="sr-only"> source for {title}</span></span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
