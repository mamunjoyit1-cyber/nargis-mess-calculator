import { useLanguage } from '../i18n/useLanguage.js'
import { todayKey } from '../utils/collection.js'
import { isActiveNotice } from '../utils/notices.js'

// One notice as a paper card on the board: title, text (line breaks kept), "ধন্যবাদান্তে" + signature.
export function NoticeCard({ notice, expired = false, children }) {
  const { t, isEnglish } = useLanguage()
  const posted = notice.at
    ? new Date(notice.at).toLocaleDateString(isEnglish ? 'en-GB' : 'bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''
  return (
    <article className={`notice-card${expired ? ' notice-card-expired' : ''}`}>
      <span className="notice-pin" aria-hidden="true">📌</span>
      {notice.title && <h4 className="notice-card-title">{notice.title}</h4>}
      <p className="notice-card-text">{notice.text}</p>
      {notice.sign && (
        <div className="notice-sign">
          <span>{t('notice.regards')}</span>
          <strong>{notice.sign}</strong>
        </div>
      )}
      <footer className="notice-card-foot">
        <span>{posted}</span>
        <span>
          {notice.until ? t('notice.until', { date: notice.until }) : ''}
          {expired ? ` · ${t('notice.expired')}` : ''}
        </span>
      </footer>
      {children}
    </article>
  )
}

// Read-only board of the notices that are still valid (live page and dashboard).
export default function NoticeList({ notices }) {
  const { t } = useLanguage()
  const today = todayKey()
  const active = (notices || []).filter((notice) => isActiveNotice(notice, today))
  if (active.length === 0) return null
  return (
    <section className="notice-board" aria-label={t('notice.boardTitle')}>
      <h3>📋 {t('notice.boardTitle')}</h3>
      <div className="notice-cards">
        {active.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}
      </div>
    </section>
  )
}
