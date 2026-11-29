import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { login } from './cloud.js'

// Username + password. (Behind the scenes the username gets a fake e-mail ending; nobody sees it.)
export default function LoginForm({ onDone }) {
  const { t } = useLanguage()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!username.trim() || !password) {
      setError(t('cloud.needBoth'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await login(username, password)
      if (onDone) onDone()
    } catch (err) {
      const code = err && err.code ? String(err.code) : ''
      setError(code.includes('network') ? t('cloud.netError') : t('cloud.badLogin'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="live-login" onSubmit={submit} noValidate>
      <label htmlFor="live-user">{t('cloud.username')}</label>
      <input
        id="live-user"
        type="text"
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="username"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        data-error={error ? 'true' : undefined}
      />
      <label htmlFor="live-pass">{t('cloud.password')}</label>
      <input
        id="live-pass"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        data-error={error ? 'true' : undefined}
      />
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" className="primary-button" disabled={busy}>
        {busy ? t('cloud.loggingIn') : t('cloud.login')}
      </button>
    </form>
  )
}
