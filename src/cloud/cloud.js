import { initializeApp } from 'firebase/app'
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  getDocs,
} from 'firebase/firestore'
import { describeChange } from './audit.js'
import { firebaseConfig, USER_DOMAIN, ADMIN_USERNAME, STAFF_USERNAMES } from './firebaseConfig.js'

// ───────────────────────── Firebase handles ─────────────────────────
const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
// Firestore keeps writes made offline and sends them when the net returns (the "offline queue").
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

const APP_PREFIX = 'nargis-mess-'
// Not prefixed with nargis-mess-, so backup/restore never touches them (same idea as the backup reminder keys).
const META_KEY = 'nargis-sync-meta-v1'
const PRECLOUD_KEY = 'nargis-precloud-copy-v1'
const DEVICE_KEY = 'nargis-device-id-v1'

// ───────────────────────── tiny store helper ─────────────────────────
function makeStore(initial) {
  let value = initial
  const listeners = new Set()
  return {
    get: () => value,
    set(next) {
      value = next
      listeners.forEach((fn) => fn())
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

// ───────────────────────── names, roles ─────────────────────────
export const usernameToEmail = (username) => `${String(username).trim().toLowerCase()}@${USER_DOMAIN}`
export const emailToUsername = (email) => String(email || '').split('@')[0]

export function roleOfEmail(email) {
  const username = emailToUsername(email)
  if (username === ADMIN_USERNAME) return 'admin'
  if (STAFF_USERNAMES.includes(username)) return 'manager'
  return 'none'
}

// { loading, user: {uid, username, role} | null }
export const authStore = makeStore({ loading: true, user: null })

onAuthStateChanged(auth, (firebaseUser) => {
  if (!firebaseUser) {
    authStore.set({ loading: false, user: null })
    return
  }
  const role = roleOfEmail(firebaseUser.email)
  if (role === 'none') {
    // Someone who is not one of the three staff logins: treat as a visitor.
    signOut(auth)
    authStore.set({ loading: false, user: null })
    return
  }
  authStore.set({
    loading: false,
    user: { uid: firebaseUser.uid, username: emailToUsername(firebaseUser.email), role },
  })
})

export async function login(username, password) {
  // Anyone who types the whole address (admin@nargis-mess.app) still gets in: only the part before @ counts.
  const clean = String(username || '').trim().toLowerCase().split('@')[0].trim()
  const credential = await signInWithEmailAndPassword(auth, usernameToEmail(clean), password)
  recordLogin(clean)
  return credential.user
}

export const logout = () => signOut(auth)

// Staff can change their own password (free; no server code needed).
export async function changeOwnPassword(currentPassword, newPassword) {
  const current = auth.currentUser
  if (!current) throw new Error('not-signed-in')
  const credential = EmailAuthProvider.credential(current.email, currentPassword)
  await reauthenticateWithCredential(current, credential)
  await updatePassword(current, newPassword)
}

// ───────────────────────── login log (username, time, device, IP) ─────────────────────────
function describeDevice(ua) {
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iPhone/iPad'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS/i.test(ua)
          ? 'Mac'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Unknown'
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /OPR\//i.test(ua)
      ? 'Opera'
      : /Firefox/i.test(ua)
        ? 'Firefox'
        : /Chrome|CriOS/i.test(ua)
          ? 'Chrome'
          : /Safari/i.test(ua)
            ? 'Safari'
            : 'Browser'
  return `${os} · ${browser}`
}

async function fetchPublicIp() {
  // Simple way: ask a free IP service from the phone. (A person could fake this by changing the code;
  // for a small trusted team that is fine. A server-side check needs a paid Firebase plan.)
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const response = await fetch('https://api.ipify.org?format=json', { signal: controller.signal })
    clearTimeout(timer)
    const body = await response.json()
    return typeof body.ip === 'string' ? body.ip : ''
  } catch {
    return ''
  }
}

async function recordLogin(username) {
  try {
    const ip = await fetchPublicIp()
    const ua = navigator.userAgent || ''
    await addDoc(collection(db, 'logins'), {
      username,
      at: Date.now(),
      ip,
      device: describeDevice(ua),
      userAgent: ua.slice(0, 300),
      platform: (navigator.userAgentData && navigator.userAgentData.platform) || '',
    })
  } catch {
    // The login log is best effort: never block a login because of it.
  }
}

export async function fetchLoginLog(count = 60) {
  const snap = await getDocs(query(collection(db, 'logins'), orderBy('at', 'desc'), limit(count)))
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// ───────────────────────── change log (who changed what) ─────────────────────────
// Best effort and silent: a failed log line never blocks the work. Offline lines wait in
// Firestore's own queue and go out when the phone is online again.
function logChange(key, before, after) {
  try {
    if (!currentUser || !db) return
    const lines = describeChange(key, before, String(after ?? ''))
    lines.forEach((line) => {
      addDoc(collection(db, 'audit'), {
        ...line,
        at: Date.now(),
        by: currentUser.username,
        device: describeDevice(navigator.userAgent || ''),
      }).catch(() => {})
    })
  } catch {
    // ignore
  }
}

export async function fetchChangeLog(count = 100) {
  const snap = await getDocs(query(collection(db, 'audit'), orderBy('at', 'desc'), limit(count)))
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// ───────────────────────── local storage watching ─────────────────────────
function isSyncKey(key) {
  return typeof key === 'string' && key.startsWith(APP_PREFIX) && !key.includes('language')
}

const nativeSet = Storage.prototype.setItem
const nativeRemove = Storage.prototype.removeItem
let applyingRemote = false
let installed = false
const dirty = new Set()

function readMeta() {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}
  } catch {
    return {}
  }
}
function writeMeta(meta) {
  try {
    nativeSet.call(localStorage, META_KEY, JSON.stringify(meta))
  } catch {
    // ignore
  }
}
function touchMeta(key, stamp) {
  const meta = readMeta()
  meta[key] = stamp
  writeMeta(meta)
}

function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36)
      nativeSet.call(localStorage, DEVICE_KEY, id)
    }
    return id
  } catch {
    return 'unknown'
  }
}

export const syncStore = makeStore({
  state: 'idle', // idle | synced | pending | offline | error
  pending: 0,
  remoteChanged: false,
  lastSyncedAt: 0,
  message: '',
})

function setSync(patch) {
  syncStore.set({ ...syncStore.get(), ...patch })
}

// Call once, before the app starts. Every write to a nargis-mess-* key is noted, so no page needs changing.
export function installStorageWatch() {
  if (installed) return
  installed = true
  Storage.prototype.setItem = function patchedSet(key, value) {
    const watch = this === localStorage && !applyingRemote && isSyncKey(key)
    const before = watch ? localStorage.getItem(key) : null
    nativeSet.call(this, key, value)
    if (watch) {
      onLocalChange(key)
      logChange(key, before, value)
    }
  }
  Storage.prototype.removeItem = function patchedRemove(key) {
    const watch = this === localStorage && !applyingRemote && isSyncKey(key)
    const before = watch ? localStorage.getItem(key) : null
    nativeRemove.call(this, key)
    if (watch) {
      onLocalChange(key)
      logChange(key, before, null)
    }
  }
}

let syncing = false
// True after the first answer FROM THE SERVER has been compared with the phone.
// Until then nothing is sent, so a stale or empty local copy can never overwrite the cloud.
let reconciled = false
let flushTimer = null
let publicTimer = null

function onLocalChange(key) {
  touchMeta(key, Date.now())
  if (!syncing) return
  dirty.add(key)
  if (!reconciled) {
    refreshStatus()
    return
  }
  refreshStatus()
  clearTimeout(flushTimer)
  flushTimer = setTimeout(flushDirty, 1200)
  schedulePublicPublish()
}

function refreshStatus() {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  const pending = dirty.size
  if (offline) setSync({ state: 'offline', pending })
  else if (pending > 0) setSync({ state: 'pending', pending })
  else setSync({ state: 'synced', pending: 0 })
}

let currentUser = null

async function pushKey(key) {
  const value = localStorage.getItem(key)
  const stamp = readMeta()[key] || Date.now()
  await setDoc(doc(db, 'mess', key), {
    value: value === null ? null : value,
    updatedAt: stamp,
    by: currentUser ? currentUser.username : '',
    device: getDeviceId(),
  })
}

async function flushDirty() {
  const keys = [...dirty]
  for (const key of keys) {
    try {
      await pushKey(key)
      dirty.delete(key)
    } catch (error) {
      setSync({ state: 'error', message: String(error && error.code ? error.code : error) })
      return
    }
  }
  refreshStatus()
  if (dirty.size === 0) setSync({ lastSyncedAt: Date.now() })
}

// ───────────────────────── public summary (what everyone may see) ─────────────────────────
function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value === null || value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

// Adds each person's batch ("room") to the monthly duty lists, so the live page can show
// "name (B3)" without publishing the resident list.
function withBatchInTeam(data) {
  const residents = data.residents || []
  const out = {}
  Object.entries(data.responsibilities || {}).forEach(([month, entry]) => {
    const fix = (list) => (Array.isArray(list) ? list : []).map((p) => ({ ...p, room: p.room || residents.find((r) => r.id === p.id)?.room || '' }))
    out[month] = { ...entry, managers: fix(entry?.managers), assistants: fix(entry?.assistants) }
  })
  return out
}

// Only safe parts: no receipts (they never leave the phone anyway), no settings, no resident list.
export function buildPublicDocs() {
  const data = readJson('nargis-mess-data-v1', {})
  const now = Date.now()
  return {
    main: {
      updatedAt: now,
      messName: localStorage.getItem('nargis-mess-name-v1') || 'Nargis Mess',
      batches: (data.batches || []).map((batch) => ({ id: batch.id, name: batch.name, ended: !!batch.ended })),
      collections: JSON.stringify(data.collections || {}),
      responsibilities: JSON.stringify(withBatchInTeam(data)),
    },
    expenses: {
      updatedAt: now,
      list: JSON.stringify(readJson('nargis-mess-expenses-v1', [])),
    },
    notices: {
      updatedAt: now,
      list: JSON.stringify(readJson('nargis-mess-notices-v1', []).map((n) => ({ id: n.id, title: n.title || '', text: n.text, sign: n.sign || '', until: n.until || '', at: n.at || 0, by: n.by || '' }))),
    },
    market: {
      updatedAt: now,
      // Only what a viewer needs: no payment rows, no edit history.
      list: JSON.stringify(
        readJson('nargis-mess-market-v1', []).map((m) => ({
          id: m.id,
          date: m.date,
          title: m.title,
          shop: m.shop,
          buyer: m.buyer,
          amount: m.amount,
          note: m.note,
          items: (m.items || []).map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit, price: i.price })),
        }))
      ),
    },
  }
}

function schedulePublicPublish() {
  clearTimeout(publicTimer)
  publicTimer = setTimeout(publishPublic, 2500)
}

export async function publishPublic() {
  if (!currentUser) return
  try {
    const docs = buildPublicDocs()
    for (const [name, body] of Object.entries(docs)) {
      if (JSON.stringify(body).length > 900000) throw new Error('public-doc-too-large:' + name)
      await setDoc(doc(db, 'public', name), body)
    }
  } catch (error) {
    setSync({ state: 'error', message: String(error && error.code ? error.code : error) })
  }
}

// Used by the public live page: no login needed.
export function subscribePublic(onChange, onError) {
  const state = {}
  const unsubscribers = ['main', 'expenses', 'market', 'notices'].map((name) =>
    onSnapshot(
      doc(db, 'public', name),
      (snap) => {
        state[name] = snap.exists() ? snap.data() : null
        onChange({ ...state })
      },
      (error) => onError && onError(error)
    )
  )
  return () => unsubscribers.forEach((fn) => fn())
}

// ───────────────────────── sync with the cloud (staff only) ─────────────────────────
function localSyncKeys() {
  const keys = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (isSyncKey(key)) keys.push(key)
  }
  return keys
}

function applyRemoteKey(key, remote) {
  applyingRemote = true
  try {
    if (remote.value === null || remote.value === undefined) nativeRemove.call(localStorage, key)
    else nativeSet.call(localStorage, key, remote.value)
  } finally {
    applyingRemote = false
  }
  touchMeta(key, remote.updatedAt || Date.now())
}

let unsubscribeSync = null
let onlineHandler = null

// askConflict(): the phone already holds its own data and the cloud holds different data.
// It must resolve to 'phone' (phone replaces cloud) or 'cloud' (cloud replaces phone).
export function startSync(user, { askConflict } = {}) {
  if (unsubscribeSync) return
  currentUser = user
  syncing = true
  reconciled = false
  setSync({ state: 'pending', message: '' })

  onlineHandler = () => {
    refreshStatus()
    if (navigator.onLine) flushDirty()
  }
  window.addEventListener('online', onlineHandler)
  window.addEventListener('offline', onlineHandler)

  unsubscribeSync = onSnapshot(
    collection(db, 'mess'),
    { includeMetadataChanges: true },
    async (snapshot) => {
      try {
        const remotes = {}
        snapshot.docs.forEach((item) => {
          remotes[item.id] = item.data()
        })

        if (!reconciled) {
          // Wait for the server's answer (not the phone's saved copy) before comparing.
          if (snapshot.metadata.fromCache) {
            refreshStatus()
            return
          }
          reconciled = true
          await reconcileFirst(remotes, askConflict)
          schedulePublicPublish()
        } else {
          let changed = false
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'removed') return
            const remote = change.doc.data()
            if (change.doc.metadata.hasPendingWrites) return // our own write, not yet confirmed
            if (remote.device === getDeviceId()) return
            const key = change.doc.id
            const localStamp = readMeta()[key] || 0
            if ((remote.updatedAt || 0) > localStamp && !dirty.has(key)) {
              applyRemoteKey(key, remote)
              changed = true
            }
          })
          if (changed) {
            setSync({ remoteChanged: true })
            schedulePublicPublish() // another phone changed something: keep the live page in step
          }
        }
        refreshStatus()
        if (dirty.size === 0) setSync({ lastSyncedAt: Date.now() })
      } catch (error) {
        setSync({ state: 'error', message: String(error && error.code ? error.code : error) })
      }
    },
    (error) => setSync({ state: 'error', message: String(error && error.code ? error.code : error) })
  )
}

async function reconcileFirst(remotes, askConflict) {
  const meta = readMeta()
  const localKeys = new Set(localSyncKeys())
  const conflicts = []
  const toPull = []
  const toPush = []

  for (const key of localKeys) {
    const remote = remotes[key]
    const local = localStorage.getItem(key)
    if (!remote) {
      toPush.push(key)
    } else if ((remote.value ?? null) === local) {
      touchMeta(key, remote.updatedAt || Date.now())
    } else if (meta[key] && meta[key] > (remote.updatedAt || 0)) {
      toPush.push(key)
    } else if (meta[key] && meta[key] <= (remote.updatedAt || 0)) {
      toPull.push(key)
    } else {
      conflicts.push(key) // the phone has data that was never synced, and the cloud differs
    }
  }
  for (const key of Object.keys(remotes)) {
    if (!isSyncKey(key)) continue
    if (!localKeys.has(key)) toPull.push(key)
  }

  if (conflicts.length > 0) {
    const decision = askConflict ? await askConflict(conflicts.length) : 'cloud'
    // Keep a copy of what was on the phone, in case the cloud side wins.
    try {
      const copy = {}
      for (const key of localKeys) copy[key] = localStorage.getItem(key)
      nativeSet.call(localStorage, PRECLOUD_KEY, JSON.stringify(copy))
    } catch {
      // ignore
    }
    if (decision === 'phone') toPush.push(...conflicts)
    else toPull.push(...conflicts)
  }

  let applied = 0
  for (const key of toPull) {
    if (remotes[key]) {
      applyRemoteKey(key, remotes[key])
      applied++
    }
  }
  for (const key of toPush) {
    // Newer stamp than anything in the cloud, so other phones accept it.
    const stamp = Math.max(Date.now(), ...Object.values(remotes).map((r) => r.updatedAt || 0)) + 1
    touchMeta(key, stamp)
    dirty.add(key)
  }
  if (dirty.size > 0) await flushDirty()

  // First sync pulled something new: reload once so every page shows it.
  if (applied > 0) {
    if (sessionStorage.getItem('nargis-reloaded-after-sync') !== '1') {
      try {
        sessionStorage.setItem('nargis-reloaded-after-sync', '1')
      } catch {
        // ignore
      }
      window.location.reload()
    } else {
      setSync({ remoteChanged: true })
    }
  }
}

export function stopSync() {
  if (unsubscribeSync) unsubscribeSync()
  unsubscribeSync = null
  syncing = false
  reconciled = false
  currentUser = null
  dirty.clear()
  clearTimeout(flushTimer)
  clearTimeout(publicTimer)
  if (onlineHandler) {
    window.removeEventListener('online', onlineHandler)
    window.removeEventListener('offline', onlineHandler)
    onlineHandler = null
  }
  setSync({ state: 'idle', pending: 0, remoteChanged: false, message: '' })
}
