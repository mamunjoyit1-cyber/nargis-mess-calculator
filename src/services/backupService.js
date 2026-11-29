import {
  getAllReceipts,
  saveReceipt,
  deleteReceipt,
} from './receiptStorage.js'

export const BACKUP_APP_NAME = 'Nargis Mess Calculator'
export const BACKUP_VERSION = 2

// Every localStorage key this app uses starts with this prefix.
// Backup and restore only ever touch keys with this prefix, so other
// projects on the same github.io origin are never read or erased.
export const APP_KEY_PREFIX = 'nargis-mess-'

// Keys whose saved value must be a JSON array / JSON object.
// (nargis-mess-name-v1 is plain text, so it is not listed here.)
const ARRAY_KEYS = [
  'nargis-mess-deposits-v1',
  'nargis-mess-expenses-v1',
  'nargis-mess-market-v1',
  'nargis-mess-item-catalog-v1',
  'nargis-mess-manager-list-v1',
]
const OBJECT_KEYS = ['nargis-mess-data-v1', 'nargis-mess-settings-v1']

function isAppKey(key) {
  return typeof key === 'string' && key.startsWith(APP_KEY_PREFIX)
}

export function readAppStorage() {
  const result = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (isAppKey(key)) result[key] = localStorage.getItem(key)
  }
  return result
}

async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToBytes(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

// Builds the backup object: app localStorage keys (+ receipt files unless includeReceipts is false).
// A backup without receipts has no "receipts" field, so restoring it keeps the receipts already on the phone.
// Returns { backup, receiptCount, receiptsFailed }.
export async function createBackup({ includeReceipts = true } = {}) {
  let receipts = []
  let receiptsFailed = false

  if (includeReceipts) {
    try {
      const stored = await getAllReceipts()
      for (const receipt of stored) {
        const { file, ...meta } = receipt
        if (!file) continue
        receipts.push({
          ...meta,
          fileName: file.name || meta.name || '',
          fileType: file.type || meta.type || '',
          fileLastModified: file.lastModified || 0,
          fileData: await blobToBase64(file),
        })
      }
    } catch (error) {
      console.error('Receipt backup error:', error)
      receipts = []
      receiptsFailed = true
    }
  }

  const backup = {
    app: BACKUP_APP_NAME,
    version: BACKUP_VERSION,
    backupDate: new Date().toISOString(),
    storage: readAppStorage(),
  }
  if (includeReceipts) backup.receipts = receipts

  return { backup, receiptCount: receipts.length, receiptsFailed }
}

// When the last real backup was taken. Kept under a key WITHOUT the "nargis-mess-" prefix
// on purpose: backup/restore only touch prefixed keys, so restoring an old backup
// never turns this date back.
const LAST_BACKUP_KEY = 'nargis-last-backup-v1'
const BACKUP_SNOOZE_KEY = 'nargis-backup-snooze-v1'
export const BACKUP_REMIND_DAYS = 7

export function markBackupDone(withReceipts) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, JSON.stringify({ at: new Date().toISOString(), withReceipts }))
  } catch {
    // not being able to remember the date must never break a backup
  }
}

export function getLastBackup() {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_BACKUP_KEY) || 'null')
    return value && value.at ? value : null
  } catch {
    return null
  }
}

// Whole days since the last backup, or null if there was never one.
export function daysSinceBackup() {
  const last = getLastBackup()
  if (!last) return null
  const days = Math.floor((Date.now() - new Date(last.at).getTime()) / 86400000)
  return Number.isFinite(days) && days >= 0 ? days : 0
}

export function snoozeBackupReminder() {
  try {
    localStorage.setItem(BACKUP_SNOOZE_KEY, new Date().toLocaleDateString('en-CA'))
  } catch {
    // ignore
  }
}

// The dashboard reminder shows when there is data, the last backup is older than a week
// (or there never was one) and it was not snoozed today.
export function shouldRemindBackup(hasData) {
  if (!hasData) return false
  try {
    if (localStorage.getItem(BACKUP_SNOOZE_KEY) === new Date().toLocaleDateString('en-CA')) return false
  } catch {
    // ignore
  }
  const days = daysSinceBackup()
  return days === null || days >= BACKUP_REMIND_DAYS
}

// Asks the browser not to clear this app's data when the phone is short of space.
// Not every browser agrees; asking is free.
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch {
    // ignore
  }
  return false
}

export async function isStoragePersistent() {
  try {
    if (navigator.storage?.persisted) return await navigator.storage.persisted()
  } catch {
    // ignore
  }
  return null
}

// Reads and validates backup text WITHOUT changing anything.
// Returns { storage, receipts } where receipts is null for old (v1)
// backups that have no receipt data (existing receipts are then kept).
// Throws Error with a short reason code if the file is not usable.
export function parseBackup(text) {
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error('not-json')
  }

  if (
    !backup ||
    backup.app !== BACKUP_APP_NAME ||
    !backup.storage ||
    typeof backup.storage !== 'object' ||
    Array.isArray(backup.storage)
  ) {
    throw new Error('wrong-format')
  }

  // Old backups saved every key of the whole origin; keep only this app's.
  const storage = {}
  for (const [key, value] of Object.entries(backup.storage)) {
    if (isAppKey(key) && typeof value === 'string') storage[key] = value
  }

  if (Object.keys(storage).length === 0) throw new Error('no-app-data')

  for (const key of ARRAY_KEYS) {
    if (!(key in storage)) continue
    let value
    try {
      value = JSON.parse(storage[key])
    } catch {
      throw new Error(`bad-data:${key}`)
    }
    if (!Array.isArray(value)) throw new Error(`bad-data:${key}`)
  }

  for (const key of OBJECT_KEYS) {
    if (!(key in storage)) continue
    let value
    try {
      value = JSON.parse(storage[key])
    } catch {
      throw new Error(`bad-data:${key}`)
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`bad-data:${key}`)
    }
  }

  let receipts = null
  if ('receipts' in backup) {
    if (!Array.isArray(backup.receipts)) throw new Error('bad-receipts')
    receipts = backup.receipts.map((item) => {
      if (
        !item ||
        item.id === undefined ||
        item.id === null ||
        typeof item.fileData !== 'string'
      ) {
        throw new Error('bad-receipts')
      }
      return item
    })
  }

  return { storage, receipts }
}

// Turns backed-up receipt entries back into IndexedDB receipt records
// (with real File objects). Does not write anything.
export function decodeReceipts(items) {
  return items.map((item) => {
    const {
      fileData,
      fileName,
      fileType,
      fileLastModified,
      ...meta
    } = item

    let bytes
    try {
      bytes = base64ToBytes(fileData)
    } catch {
      throw new Error('bad-receipts')
    }

    const file = new File([bytes], fileName || meta.name || 'receipt', {
      type: fileType || meta.type || '',
      lastModified: fileLastModified || Date.now(),
    })

    return { ...meta, file }
  })
}

function writeAppStorage(storage) {
  const existing = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (isAppKey(key)) existing.push(key)
  }
  existing.forEach((key) => localStorage.removeItem(key))
  Object.entries(storage).forEach(([key, value]) => {
    localStorage.setItem(key, value)
  })
}

// Applies a restore. Safe order:
//  1. receipts are added/updated first (nothing is deleted yet),
//  2. app localStorage keys are replaced (rolled back if anything fails),
//  3. receipts that are not in the backup are removed last.
// Only keys starting with "nargis-mess-" are ever touched.
export async function applyRestore({ storage, receipts }) {
  const previousStorage = readAppStorage()
  let decoded = null
  let previousReceiptIds = []

  if (receipts !== null) {
    decoded = decodeReceipts(receipts)
    previousReceiptIds = (await getAllReceipts()).map((item) => item.id)
    for (const receipt of decoded) await saveReceipt(receipt)
  }

  try {
    writeAppStorage(storage)
  } catch (error) {
    try {
      writeAppStorage(previousStorage)
    } catch (rollbackError) {
      console.error('Rollback failed:', rollbackError)
    }
    throw error
  }

  if (decoded) {
    const keep = new Set(decoded.map((item) => item.id))
    for (const id of previousReceiptIds) {
      if (!keep.has(id)) await deleteReceipt(id)
    }
  }
}
