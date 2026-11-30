import { useState } from 'react'
import { useLanguage } from '../i18n/useLanguage.js'
import { useDialog } from '../hooks/useDialog.js'
import { getLastBackup } from '../services/backupService.js'
import { clearAllReceipts } from '../services/receiptStorage.js'
import { countMoneyEntries, clearMoneyEntries } from '../utils/resetMoney.js'

// A backup counts if it was taken in the last 30 minutes.
function isFresh(last) {
  return !!last && Date.now() - new Date(last.at).getTime() < 30 * 60 * 1000
}

// Admin only. Takes a backup file first, asks to type a word, then removes the money entries only.
export default function ResetMoney() {
  const { t } = useLanguage()
  const { showAlert } = useDialog()
  const [counts, setCounts] = useState(() => countMoneyEntries())
  const [word, setWord] = useState('')
  const [withReceipts, setWithReceipts] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const secret = t('reset.word')

  async function run() {
    setError('')
    if (word.trim() !== secret) {
      setError(t('reset.wordWrong', { word: secret }))
      return
    }
    // A fresh backup (taken with the Backup buttons above, from this phone) is required first.
    const last = getLastBackup()
    const fresh = isFresh(last)
    if (!fresh || (withReceipts && !last.withReceipts)) {
      setError(t(withReceipts && fresh ? 'reset.needReceiptBackup' : 'reset.needBackup'))
      return
    }
    setBusy(true)
    try {
      // Then remove only the money entries.
      clearMoneyEntries()
      if (withReceipts) await clearAllReceipts()
      await showAlert(t('reset.done'))
      window.location.reload()
    } catch {
      setError(t('reset.failed'))
      setBusy(false)
    }
  }

  const total = counts.payments + counts.handovers + counts.deposits + counts.expenses + counts.market

  return (
    <div className="resident-panel">
      <h3>{t('reset.title')}</h3>
      <p>{t('reset.keeps')}</p>
      <p>
        {t('reset.counts', {
          payments: counts.payments,
          handovers: counts.handovers,
          deposits: counts.deposits,
          expenses: counts.expenses,
          market: counts.market,
        })}
      </p>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={withReceipts} onChange={(event) => setWithReceipts(event.target.checked)} />
        {t('reset.receipts')}
      </label>
      <p className="dash-muted">{t('reset.backupNote')}</p>
      <div className="live-login">
        <label htmlFor="reset-word">{t('reset.typeWord', { word: secret })}</label>
        <input
          id="reset-word"
          type="text"
          value={word}
          onChange={(event) => {
            setWord(event.target.value)
            setError('')
          }}
          data-error={error ? 'true' : undefined}
        />
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="resident-actions">
          <button type="button" className="delete-action" onClick={run} disabled={busy}>
            {busy ? t('cloud.loading') : t('reset.button')}
          </button>
          <button type="button" onClick={() => setCounts(countMoneyEntries())}>
            {t('reset.refreshCounts')}
          </button>
        </div>
        {total === 0 && <p className="dash-muted">{t('reset.nothing')}</p>}
      </div>
    </div>
  )
}
