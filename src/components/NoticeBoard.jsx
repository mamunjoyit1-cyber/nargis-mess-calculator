import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { useDialog } from '../hooks/useDialog.js'
import { useAuth } from '../cloud/hooks.js'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError, Req } from './FormBits.jsx'
import { todayKey } from '../utils/collection.js'
import { readNotices, saveNotices, newNoticeId, isActiveNotice } from '../utils/notices.js'

// Managers and the admin write notices here. Everybody sees them on the live page.
export default function NoticeBoard() {
  const { t } = useLanguage()
  const { showConfirm } = useDialog()
  const { user } = useAuth()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const [notices, setNotices] = useState(() => readNotices())
  const [text, setText] = useState('')
  const [until, setUntil] = useState('')
  const today = todayKey()

  function add(event) {
    event.preventDefault()
    const clean = text.trim()
    if (fail({ text: !clean && t('form.required') })) return
    reset()
    const next = [{ id: newNoticeId(), text: clean, until, at: Date.now(), by: user ? user.username : '' }, ...notices]
    saveNotices(next)
    setNotices(next)
    setText('')
    setUntil('')
  }

  async function remove(notice) {
    if (!(await showConfirm(t('notice.deleteConfirm'), { danger: true }))) return
    const next = notices.filter((item) => item.id !== notice.id)
    saveNotices(next)
    setNotices(next)
  }

  return (
    <section className="panel notice-panel" style={{ marginBottom: 20 }}>
      <h3>📢 {t('notice.title')}</h3>
      <form onSubmit={add} noValidate className="notice-form">
        <label htmlFor="notice-text">{t('notice.write')}<Req /></label>
        <textarea
          id="notice-text"
          rows={2}
          {...mark('text', '')}
          value={text}
          placeholder={t('notice.placeholder')}
          onChange={(event) => {
            setText(event.target.value)
            clear('text')
          }}
        />
        <FieldError message={errors.text} />
        <label htmlFor="notice-until">{t('notice.untilLabel')}</label>
        <input id="notice-until" type="date" value={until} min={today} onChange={(event) => setUntil(event.target.value)} />
        <button type="submit" className="primary-button">{t('notice.add')}</button>
      </form>

      {notices.length === 0 && <p className="dash-muted">{t('notice.none')}</p>}
      {notices.map((notice) => {
        const active = isActiveNotice(notice, today)
        return (
          <div key={notice.id} className={`notice-row ${active ? '' : 'notice-expired'}`}>
            <div>
              <div>{notice.text}</div>
              <small className="dash-muted">
                {notice.by ? `${notice.by} · ` : ''}
                {notice.until ? t('notice.until', { date: notice.until }) : t('notice.noEnd')}
                {!active && ` · ${t('notice.expired')}`}
              </small>
            </div>
            <button type="button" className="delete-action" onClick={() => remove(notice)}>
              {t('common.delete')}
            </button>
          </div>
        )
      })}
    </section>
  )
}
