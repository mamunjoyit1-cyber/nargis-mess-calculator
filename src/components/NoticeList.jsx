import { useLanguage } from '../i18n/useLanguage.js'
import { todayKey } from '../utils/collection.js'
import { isActiveNotice } from '../utils/notices.js'

// Read-only list of the notices that are still valid (live page and dashboard).
export default function NoticeList({ notices }) {
  const { t } = useLanguage()
  const today = todayKey()
  const active = (notices || []).filter((notice) => isActiveNotice(notice, today))
  if (active.length === 0) return null
  return (
    <section className="notice-box" aria-label={t('notice.title')}>
      <h3>📢 {t('notice.title')}</h3>
      {active.map((notice) => (
        <p key={notice.id} className="notice-item">
          {notice.text}
          {notice.until && <small> · {t('notice.until', { date: notice.until })}</small>}
        </p>
      ))}
    </section>
  )
}
