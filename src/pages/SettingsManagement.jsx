import { useState } from 'react'
import { useDialog } from '../hooks/useDialog.js'
import { displayMessName } from '../utils/messName.js'
import DeveloperInfo from '../components/DeveloperInfo.jsx'
import {
  createBackup,
  parseBackup,
  applyRestore,
} from '../services/backupService.js'

const SETTINGS_KEY = 'nargis-mess-settings-v1'

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
  } catch {
    return {}
  }
}

export default function SettingsManagement({ isEnglish, setLanguage, setMessName }) {
  const { showConfirm } = useDialog()
  const saved = readSettings()
  const [messName, setName] = useState(
    displayMessName(
      saved.messName || localStorage.getItem('nargis-mess-name-v1'),
      isEnglish
    )
  )
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function saveSettings() {
    const name = messName.trim() || 'Nargis Mess'
    localStorage.setItem('nargis-mess-name-v1', name)
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ ...readSettings(), messName: name })
    )
    setMessName(name)
    setMessage(isEnglish ? 'Settings saved.' : 'সেটিংস সংরক্ষণ হয়েছে।')
  }

  function downloadJSON(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  function describeRestoreError(error) {
    const code = String(error?.message || '')

    if (code.startsWith('bad-data:')) {
      return isEnglish
        ? 'The backup file has damaged data. Nothing was changed.'
        : 'Backup ফাইলের ডাটা নষ্ট। কিছুই বদলানো হয়নি।'
    }
    if (code === 'bad-receipts') {
      return isEnglish
        ? 'The receipt data in the backup is damaged. Nothing was changed.'
        : 'Backup-এর রসিদের ডাটা নষ্ট। কিছুই বদলানো হয়নি।'
    }
    if (code === 'no-app-data') {
      return isEnglish
        ? 'This file has no Nargis Mess data. Nothing was changed.'
        : 'এই ফাইলে Nargis Mess-এর কোনো ডাটা নেই। কিছুই বদলানো হয়নি।'
    }
    return isEnglish
      ? 'Invalid or unreadable backup file. Nothing was changed.'
      : 'Backup ফাইলটি সঠিক নয় অথবা পড়া যাচ্ছে না। কিছুই বদলানো হয়নি।'
  }

  async function backupData() {
    setBusy(true)
    try {
      const { backup, receiptCount, receiptsFailed } = await createBackup()

      downloadJSON(
        backup,
        `nargis-mess-backup-${new Date().toISOString().slice(0, 10)}.json`
      )

      if (receiptsFailed) {
        setMessage(
          isEnglish
            ? 'Backup downloaded, but receipts could not be read, so they are NOT in this file.'
            : 'Backup ডাউনলোড হয়েছে, কিন্তু রসিদ পড়া যায়নি, তাই রসিদ এই ফাইলে নেই।'
        )
      } else {
        setMessage(
          isEnglish
            ? `Backup downloaded (${receiptCount} receipt files included).`
            : `Backup ডাউনলোড হয়েছে (${receiptCount}টি রসিদ ফাইল সহ)।`
        )
      }
    } catch (error) {
      console.error(error)
      setMessage(
        isEnglish ? 'Backup could not be created.' : 'Backup তৈরি করা যায়নি।'
      )
    } finally {
      setBusy(false)
    }
  }

  function restoreData(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const reader = new FileReader()
    reader.onload = async () => {
      let parsed

      // 1. Read and check the file first. Nothing is changed yet.
      try {
        parsed = parseBackup(reader.result)
      } catch (error) {
        setMessage(describeRestoreError(error))
        return
      }

      const receiptNote =
        parsed.receipts === null
          ? isEnglish
            ? 'This is an older backup without receipts; your current receipts will be kept.'
            : 'এটি রসিদ ছাড়া পুরোনো Backup; বর্তমান রসিদগুলো থেকে যাবে।'
          : isEnglish
            ? `It includes ${parsed.receipts.length} receipt files.`
            : `এতে ${parsed.receipts.length}টি রসিদ ফাইল আছে।`

      if (
        !(await showConfirm(
          (isEnglish
            ? 'Restore this backup? Current app data will be replaced. '
            : 'এই Backup Restore করবেন? বর্তমান অ্যাপের ডাটা Backup-এর ডাটা দিয়ে বদলে যাবে। ') +
            receiptNote,
          { danger: true, confirmLabel: isEnglish ? 'Restore' : 'Restore করুন' }
        ))
      ) {
        return
      }

      setBusy(true)
      try {
        // 2. Save a safety copy of the current data. If this fails, stop.
        const { backup: current } = await createBackup()
        downloadJSON(
          current,
          `nargis-mess-before-restore-${new Date().toISOString().slice(0, 10)}.json`
        )

        // 3. Replace only this app's data.
        await applyRestore(parsed)

        const restoredName =
          localStorage.getItem('nargis-mess-name-v1') || 'Nargis Mess'
        setMessName(restoredName)
        setName(displayMessName(restoredName, isEnglish))
        setMessage(
          isEnglish
            ? 'Backup restored. Reloading app...'
            : 'Backup Restore হয়েছে। অ্যাপ Reload হচ্ছে...'
        )
        window.setTimeout(() => window.location.reload(), 700)
      } catch (error) {
        console.error('Restore error:', error)
        setBusy(false)
        setMessage(
          isEnglish
            ? 'Restore failed. Your app data was left as it was; a safety copy was downloaded.'
            : 'Restore করা যায়নি। অ্যাপের ডাটা আগের মতোই আছে; একটি নিরাপত্তা কপি ডাউনলোড হয়েছে।'
        )
      }
    }
    reader.readAsText(file)
  }

  const sectionStyle = {
    background: 'var(--card-bg, #fff)',
    border: '1px solid var(--border-color, #e5e7eb)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  }

  const buttonStyle = {
    padding: '10px 16px',
    border: '1px solid #d1d5db',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 14,
  }

  return (
    <div>
      <div className="panel" style={{ marginBottom: 18 }}>
        <h2>{isEnglish ? 'Settings' : 'সেটিংস'}</h2>
        <p>
          {isEnglish
            ? 'Manage mess information, language and app data.'
            : 'মেসের তথ্য, ভাষা এবং অ্যাপের ডাটা পরিচালনা করুন।'}
        </p>
      </div>

      <section style={sectionStyle}>
        <h3>{isEnglish ? 'Mess information' : 'মেসের তথ্য'}</h3>
        <label style={{ display: 'block', marginBottom: 8 }}>
          {isEnglish ? 'Mess name' : 'মেসের নাম'}
        </label>
        <input
          value={messName}
          onChange={event => setName(event.target.value)}
          placeholder={isEnglish ? 'Enter mess name' : 'মেসের নাম লিখুন'}
          style={{
            width: '100%',
            maxWidth: 420,
            boxSizing: 'border-box',
            padding: 11,
            border: '1px solid #d1d5db',
            borderRadius: 8,
            marginBottom: 12,
          }}
        />
        <div>
          <button style={buttonStyle} onClick={saveSettings}>
            {isEnglish ? 'Save changes' : 'পরিবর্তন সংরক্ষণ'}
          </button>
        </div>
      </section>

      <section style={sectionStyle}>
        <h3>{isEnglish ? 'Language' : 'ভাষা'}</h3>
        <p>{isEnglish ? 'Choose app language.' : 'অ্যাপের ভাষা নির্বাচন করুন।'}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            style={buttonStyle}
            onClick={() => setLanguage('বাংলা')}
          >
            বাংলা
          </button>
          <button
            style={buttonStyle}
            onClick={() => setLanguage('English')}
          >
            English
          </button>
        </div>
      </section>

      <section style={sectionStyle}>
        <h3>{isEnglish ? 'Backup and restore' : 'ডাটা Backup ও Restore'}</h3>
        <p>
          {isEnglish
            ? 'Download a backup of app data or restore from a previous backup file.'
            : 'অ্যাপের ডাটার Backup ডাউনলোড করুন অথবা আগের Backup ফাইল থেকে Restore করুন।'}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button style={buttonStyle} onClick={backupData} disabled={busy}>
            {isEnglish ? 'Download Backup' : 'Backup ডাউনলোড'}
          </button>
          <label style={buttonStyle}>
            {isEnglish ? 'Restore Backup' : 'Backup Restore'}
            <input
              type="file"
              accept=".json,application/json"
              onChange={restoreData}
              disabled={busy}
              style={{ display: 'none' }}
            />
          </label>
        </div>
        <p style={{ fontSize: 13, marginTop: 12, color: '#6b7280' }}>
          {isEnglish
            ? 'Backup includes receipt files. Keep backup files in a safe place. Restore replaces current app data.'
            : 'Backup ফাইল নিরাপদ জায়গায় রাখুন। Restore করলে বর্তমান অ্যাপের ডাটা বদলে যাবে।'}
        </p>
      </section>

      <DeveloperInfo />

      {message && (
        <p role="status" style={{ padding: 12, borderRadius: 8, background: '#f0fdf4' }}>
          {message}
        </p>
      )}
    </div>
  )
}
