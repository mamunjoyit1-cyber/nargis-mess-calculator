import { useLanguage } from '../i18n/useLanguage.js'
import { HELP } from '../utils/helpContent.js'

// Help page ("সহায়িকা"): short how-to in Bangla or English, one fold-out box per topic.
function HelpPage() {
  const { t, isEnglish } = useLanguage()
  const sections = HELP[isEnglish ? 'en' : 'bn']
  return (
    <div className="resident-page help-page">
      <div className="resident-heading"><div><h2>{t('help.title')}</h2><p>{t('help.subtitle')}</p></div></div>
      {sections.map(([title, lines], i) => (
        <details key={title} className="resident-panel help-box" open={i === 0}>
          <summary><strong>{title}</strong></summary>
          <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </details>
      ))}
    </div>
  )
}

export default HelpPage
