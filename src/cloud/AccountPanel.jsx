import { useEffect, useState } from 'react'
import { useAuth } from './hooks.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { changeOwnPassword, fetchChangeLog, fetchLoginLog, logout } from './cloud.js'

// Settings card: who is logged in, change own password, log out, and (admin only) the login log.
export default function AccountPanel() {
  const { t, isEnglish } = useLanguage()
  const { user } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [message, setMessage] = useState('')
  const [log, setLog] = useState(null)
  const [changes, setChanges] = useState(null)

  useEffect(() => {
    if (user?.role !== 'admin') return undefined
    let alive = true
    fetchLoginLog()
      .then((rows) => alive && setLog(rows))
      .catch(() => alive && setLog([]))
    fetchChangeLog()
      .then((rows) => alive && setChanges(rows))
      .catch(() => alive && setChanges([]))
    return () => {
      alive = false
    }
  }, [user?.role])

  if (!user) return null

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    if (next.length < 6) {
      setMessage(t('cloud.pwShort'))
      return
    }
    try {
      await changeOwnPassword(current, next)
      setCurrent('')
      setNext('')
      setMessage(t('cloud.pwChanged'))
    } catch {
      setMessage(t('cloud.pwFailed'))
    }
  }

  return (
    <div className="resident-panel">
      <h3>{t('cloud.account')}</h3>
      <p>
        {t('cloud.signedAs', {
          name: user.username,
          role: user.role === 'admin' ? t('cloud.roleAdmin') : t('cloud.roleManager'),
        })}
      </p>
      <form onSubmit={submit} className="live-login" noValidate>
        <label htmlFor="acc-current">{t('cloud.currentPw')}</label>
        <input id="acc-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <label htmlFor="acc-new">{t('cloud.newPw')}</label>
        <input id="acc-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        {message && <p role="status">{message}</p>}
        <div className="resident-actions">
          <button type="submit">{t('cloud.changePw')}</button>
          <button type="button" className="delete-action" onClick={() => logout()}>{t('cloud.logout')}</button>
        </div>
      </form>

      {user.role === 'admin' && (
        <>
          <h3 style={{ marginTop: 16 }}>{t('cloud.loginLog')}</h3>
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('cloud.logUser')}</th>
                  <th>{t('cloud.logTime')}</th>
                  <th>{t('cloud.logDevice')}</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {(log || []).map((row) => (
                  <tr key={row.id}>
                    <td>{row.username}</td>
                    <td>{new Date(row.at).toLocaleString(isEnglish ? 'en-GB' : 'bn-BD')}</td>
                    <td>{row.device}</td>
                    <td>{row.ip || '—'}</td>
                  </tr>
                ))}
                {log && log.length === 0 && <tr><td colSpan="4">{t('cloud.none')}</td></tr>}
                {!log && <tr><td colSpan="4">{t('cloud.loading')}</td></tr>}
              </tbody>
            </table>
          </div>

          <h3 style={{ marginTop: 16 }}>{t('audit.title')}</h3>
          <p className="dash-muted">{t('audit.hint')}</p>
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('cloud.logTime')}</th>
                  <th>{t('cloud.logUser')}</th>
                  <th>{t('audit.what')}</th>
                  <th>{t('audit.amount')}</th>
                </tr>
              </thead>
              <tbody>
                {(changes || []).map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.at).toLocaleString(isEnglish ? 'en-GB' : 'bn-BD')}</td>
                    <td>{row.by}</td>
                    <td>
                      <strong>{t(`audit.act.${row.action}`)}</strong> · {t(`audit.area.${row.area}`)}
                      {row.text ? ` · ${row.text}` : ''}
                    </td>
                    <td>
                      {row.amount !== undefined ? `৳ ${Number(row.amount).toLocaleString('en-IN')}` : '—'}
                      {row.action === 'edit' && row.oldAmount !== undefined && row.oldAmount !== row.amount
                        ? ` (${t('audit.was')} ${Number(row.oldAmount).toLocaleString('en-IN')})`
                        : ''}
                    </td>
                  </tr>
                ))}
                {changes && changes.length === 0 && <tr><td colSpan="4">{t('audit.none')}</td></tr>}
                {!changes && <tr><td colSpan="4">{t('cloud.loading')}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
