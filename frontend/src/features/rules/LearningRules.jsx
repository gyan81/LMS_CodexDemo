import './LearningRules.css'

export function LearningRules({ t }) {
  return (
    <section className="learning-rules" id="rules" aria-labelledby="rules-title">
      <div className="shell">
        <h2 id="rules-title" tabIndex={-1}>{t('Learning rules')}</h2>
        <ul className="learning-rules-list" role="list">
          <li>
            <h3>{t('Respect other learners')}</h3>
            <p>{t('Keep feedback constructive and give others room to ask questions.')}</p>
          </li>
          <li>
            <h3>{t('Submit your own work')}</h3>
            <p>{t('Credit any tutorials, code, or other sources you use in an assignment.')}</p>
          </li>
          <li>
            <h3>{t('Keep your account secure')}</h3>
            <p>{t('Keep your password and invitation codes private. Sign out on shared devices.')}</p>
          </li>
        </ul>
      </div>
    </section>
  )
}
