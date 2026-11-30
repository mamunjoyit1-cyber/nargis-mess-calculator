import { NoticeCard } from './NoticeList.jsx'
import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { useDialog } from '../hooks/useDialog.js'
import { useAuth } from '../cloud/hooks.js'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError, Req } from './FormBits.jsx'
import { todayKey } from '../utils/collection.js'
import { readNotices, saveNotices, newNoticeId, isActiveNotice } from '../utils/notices.js'

// Managers and the admin write notices here. Everybody sees them on the live page.
// The last signature is remembered on this phone (not part of the backup).
const SIGN_KEY = 'nargis-notice-sign'
function readSign() {
  try { return localStorage.getItem(SIGN_KEY) || '' } catch { return '' }
}
function saveSign(value) {
  try { localStorage.setItem(SIGN_KEY, value) } catch { /* ignore */ }
}

export default function NoticeBoard() {
  const { t } = useLanguage()
  const { showConfirm } = useDialog()
  const { user } = useAuth()
  const { errors, fail, clear, reset, mark } = useFormErrors()
  const [notices, setNotices] = useState(() => readNotices())
  const [text, setText] = useState('')
  const [until, setUntil] = useState('')
  const [title, setTitle] = useState('')
  const [sign, setSign] = useState(readSign)
  const today = todayKey()

  function add(event) {
    event.preventDefault()
    const clean = text.trim()
    if (fail({ text: !clean && t('form.required'), until: until && until < today && t('notice.untilPast') })) return
    reset()
    const next = [{ id: newNoticeId(), text: clean, until, title: title.trim(), sign: sign.trim(), at: Date.now(), by: user ? user.username : '' }, ...notices]
    saveNotices(next)
    saveSign(sign.trim())
    setNotices(next)
    setText('')
    setTitle('')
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
      <h3>📋 {t('notice.boardTitle')}</h3>
      <form onSubmit={add} noValidate className="notice-form">
        <label htmlFor="notice-title">{t('notice.subject')}</label>
        <input id="notice-title" value={title} maxLength={80} placeholder={t('notice.subjectPlaceholder')} onChange={(event) => setTitle(event.target.value)} />
        <label htmlFor="notice-text">{t('notice.write')}<Req /></label>
        <textarea
          id="notice-text"
          rows={4}
          {...mark('text', '')}
          value={text}
          placeholder={t('notice.placeholder')}
          onChange={(event) => {
            setText(event.target.value)
            clear('text')
          }}
        />
        <FieldError message={errors.text} />
        <label htmlFor="notice-sign">{t('notice.regards')}</label>
        <input id="notice-sign" value={sign} maxLength={120} placeholder={t('notice.signPlaceholder')} onChange={(event) => setSign(event.target.value)} />
        <label htmlFor="notice-until">{t('notice.untilLabel')}</label>
        <input {...mark('until')} id="notice-until" type="date" value={until} min={today} onChange={(event) => { setUntil(event.target.value); clear('until') }} />
        <FieldError message={errors.until} />
        <button type="submit" className="primary-button">{t('notice.add')}</button>
      </form>

      {notices.length === 0 && <p className="dash-muted">{t('notice.none')}</p>}
      <div className="notice-cards">
        {notices.map((notice) => {
          const active = isActiveNotice(notice, today)
          return (
            <NoticeCard key={notice.id} notice={notice} expired={!active}>
              <button type="button" className="delete-action notice-del" onClick={() => remove(notice)}>
                {t('common.delete')}
              </button>
            </NoticeCard>
          )
        })}
      </div>
    </section>
  )
}
