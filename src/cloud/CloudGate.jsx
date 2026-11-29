import { useEffect } from 'react'
import { useAuth } from './hooks.js'
import { startSync, stopSync } from './cloud.js'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import LiveView from './LiveView.jsx'

// Visitors see the live page. After login the real app opens and starts syncing.
export default function CloudGate({ children }) {
  const { loading, user } = useAuth()
  const { showConfirm } = useDialog()
  const { t } = useLanguage()

  useEffect(() => {
    if (!user) return undefined
    startSync(user, {
      askConflict: async (count) =>
        (await showConfirm(t('cloud.conflict', { count }))) ? 'phone' : 'cloud',
    })
    return () => stopSync()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid])

  if (loading) return <div className="live-page"><p>{t('cloud.loading')}</p></div>
  if (!user) return <LiveView />
  return children
}
