import { useSyncState, useAuth } from './hooks.js'
import { useLanguage } from '../i18n/useLanguage.js'

// Small status chip in the top bar: Synced / N pending / Offline / problem, plus a refresh prompt.
export default function CloudChip() {
  const { t } = useLanguage()
  const { user } = useAuth()
  const sync = useSyncState()
  if (!user) return null

  const label =
    sync.state === 'synced'
      ? t('cloud.synced')
      : sync.state === 'pending'
        ? t('cloud.pending', { count: sync.pending })
        : sync.state === 'offline'
          ? t('cloud.offline')
          : sync.state === 'error'
            ? t('cloud.syncError')
            : t('cloud.syncing')

  return (
    <span className="cloud-chip-wrap">
      <span className={`cloud-chip cloud-${sync.state}`} title={sync.message || ''}>
        {label}
      </span>
      {sync.remoteChanged && (
        <button type="button" className="cloud-refresh" onClick={() => window.location.reload()}>
          {t('cloud.refresh')}
        </button>
      )}
    </span>
  )
}
