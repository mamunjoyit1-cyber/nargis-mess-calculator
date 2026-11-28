import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'

// Registers the offline service worker (production only) and, when a new
// version of the app has been downloaded, asks the person before switching.
function UpdateNotice() {
  const { t } = useLanguage()
  const [waiting, setWaiting] = useState(null)

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return undefined
    let cancelled = false
    let registration = null
    let reloading = false

    const watch = (reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing
        if (!worker) return
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller && !cancelled) {
            setWaiting(worker)
          }
        })
      })
    }

    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((reg) => {
        registration = reg
        watch(reg)
      })
      .catch(() => {})

    const checkForUpdate = () => registration?.update().catch(() => {})
    const onControllerChange = () => {
      if (reloading) return
      reloading = true
      window.location.reload()
    }
    window.addEventListener('focus', checkForUpdate)
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    return () => {
      cancelled = true
      window.removeEventListener('focus', checkForUpdate)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [])

  if (!waiting) return null

  return (
    <div className="update-notice" role="status">
      <span>{t('update.text')}</span>
      <button type="button" className="primary-button" onClick={() => waiting.postMessage('SKIP_WAITING')}>
        {t('update.button')}
      </button>
      <button type="button" className="update-later" onClick={() => setWaiting(null)}>
        {t('update.later')}
      </button>
    </div>
  )
}

export default UpdateNotice
