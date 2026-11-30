import { useEffect, useMemo, useRef, useState } from 'react'
import { useDialog } from '../hooks/useDialog.js'
import { useLanguage } from '../i18n/useLanguage.js'
import {
  saveReceipt,
  getAllReceipts,
  deleteReceipt,
} from '../services/receiptStorage.js'
import { compressImage } from '../utils/imageCompress.js'
import { useFormErrors } from '../hooks/useFormErrors.js'
import { FieldError, Req } from '../components/FormBits.jsx'
import { useMessData } from '../store/messData.js'
import { getMonthResponsibility } from '../utils/responsibility.js'
import { comparePrice, unitRate, shownRate, cleanRate } from '../utils/priceMemory.js'

const MARKET_KEY = 'nargis-mess-market-v1'
const ITEM_KEY = 'nargis-mess-item-catalog-v1'
const MANAGER_KEY = 'nargis-mess-manager-list-v1'
const REMOVED_KEY = 'nargis-mess-item-removed-v1'
const itemKey = (name) => String(name || '').trim().toLowerCase()
// Remember default items the user removed or renamed, so they do not come back on reload.
function markDefaultRemoved(name) {
  const key = itemKey(name)
  if (!DEFAULT_ITEMS.some((d) => itemKey(d.name) === key)) return
  const list = readList(REMOVED_KEY, [])
  if (list.includes(key)) return
  localStorage.setItem(REMOVED_KEY, JSON.stringify([...list, key]))
}
const STAFF_BUYER = 'হোস্টেল বুয়া / স্টাফ'

const DEFAULT_ITEMS = [
  ['চাল','শস্য ও ডাল','কেজি'],['মিনিকেট চাল','শস্য ও ডাল','কেজি'],['আতপ চাল','শস্য ও ডাল','কেজি'],
  ['মসুর ডাল','শস্য ও ডাল','কেজি'],['মুগ ডাল','শস্য ও ডাল','কেজি'],['ছোলার ডাল','শস্য ও ডাল','কেজি'],
  ['আলু','সবজি','কেজি'],['পেঁয়াজ','সবজি','কেজি'],['রসুন','সবজি','কেজি'],['আদা','সবজি','কেজি'],
  ['টমেটো','সবজি','কেজি'],['বেগুন','সবজি','কেজি'],['লাউ','সবজি','পিস'],['পটল','সবজি','কেজি'],
  ['কুমড়া','সবজি','কেজি'],['শসা','সবজি','কেজি'],['গাজর','সবজি','কেজি'],['ফুলকপি','সবজি','পিস'],
  ['বাঁধাকপি','সবজি','পিস'],['পালং শাক','সবজি','আঁটি'],['লাল শাক','সবজি','আঁটি'],['ধনেপাতা','সবজি','মুঠা'],
  ['কাঁচামরিচ','সবজি','গ্রাম'],['লেবু','সবজি','পিস'],['রুই মাছ','মাছ','কেজি'],['কাতলা মাছ','মাছ','কেজি'],
  ['ইলিশ মাছ','মাছ','কেজি'],['পাঙ্গাস মাছ','মাছ','কেজি'],['তেলাপিয়া মাছ','মাছ','কেজি'],['কই মাছ','মাছ','কেজি'],
  ['শিং মাছ','মাছ','কেজি'],['মাগুর মাছ','মাছ','কেজি'],['পাবদা মাছ','মাছ','কেজি'],['টেংরা মাছ','মাছ','কেজি'],
  ['চিংড়ি','মাছ','কেজি'],['বোয়াল মাছ','মাছ','কেজি'],['মুরগি','মাংস','কেজি'],['গরুর মাংস','মাংস','কেজি'],
  ['খাসির মাংস','মাংস','কেজি'],['ডিম','দুধ ও ডিম','পিস'],['দুধ','দুধ ও ডিম','লিটার'],['দই','দুধ ও ডিম','কেজি'],
  ['সয়াবিন তেল','মসলা ও রান্নার সামগ্রী','লিটার'],['সরিষার তেল','মসলা ও রান্নার সামগ্রী','লিটার'],
  ['লবণ','মসলা ও রান্নার সামগ্রী','কেজি'],['চিনি','মসলা ও রান্নার সামগ্রী','কেজি'],
  ['হলুদ গুঁড়া','মসলা','গ্রাম'],['মরিচ গুঁড়া','মসলা','গ্রাম'],['ধনিয়া গুঁড়া','মসলা','গ্রাম'],['জিরা গুঁড়া','মসলা','গ্রাম'],
  ['জিরা','মসলা','গ্রাম'],['গরম মসলা','মসলা','গ্রাম'],['দারুচিনি','মসলা','গ্রাম'],['এলাচ','মসলা','গ্রাম'],
  ['লবঙ্গ','মসলা','গ্রাম'],['গোলমরিচ','মসলা','গ্রাম'],['তেজপাতা','মসলা','গ্রাম'],['সরিষা','মসলা','গ্রাম'],
  ['মেথি','মসলা','গ্রাম'],['আটা','শস্য ও ডাল','কেজি'],['ময়দা','শস্য ও ডাল','কেজি'],['সুজি','শস্য ও ডাল','কেজি'],
  ['নুডলস','অন্যান্য','প্যাকেট'],['সাবান','অন্যান্য','পিস'],['গ্যাস','গ্যাস','বোতল'],
  ['বাজারে যাতায়াত','যাতায়াত','ট্রিপ'],['বাজার বহন/রিকশা','যাতায়াত','ট্রিপ'],['অন্যান্য খরচ','অন্যান্য খরচ','টাকা'],
  ['রান্নার লবণ','মসলা ও রান্নার সামগ্রী','প্যাকেট'],
  ['খাবার লবণ','মসলা ও রান্নার সামগ্রী','প্যাকেট'],
  ['শুকনা মরিচ (গোটা)','মসলা','কেজি'],
  ['শুকনা মরিচ গুঁড়া','মসলা','কেজি'],
  ['হারপিক','অন্যান্য','পিস'],
  ['ভিক্সল','অন্যান্য','পিস'],
  ['ভিম গুঁড়া','অন্যান্য','গ্রাম'],
  ['ভিম বার','অন্যান্য','পিস'],
  ['পলিথিন','অন্যান্য','কেজি'],
  ['হুইল পাউডার','অন্যান্য','প্যাকেট'],
  ['ব্লিচিং পাউডার','অন্যান্য','গ্রাম'],
  ['ঝাড়ু','অন্যান্য','পিস'],
  ['মাজনি','অন্যান্য','পিস'],
  ['গামছা (বড়)','অন্যান্য','পিস'],
  ['পান','অন্যান্য','পিস'],
  ['সুপারি','অন্যান্য','পিস'],
  ['জর্দা','অন্যান্য','পিস'],
].map(([name, category, unit], i) => ({ id: `default-${i}`, name, category, unit }))

const UNITS = ['কেজি','গ্রাম','পিস','টি','ডজন','হালি','আঁটি','লিটার','মিলিলিটার','জোড়া','গ্লাস','কাপ','কৌটা','প্যাকেট','বোতল','কার্টন','বস্তা','ঝুড়ি','ট্রিপ','টাকা','মোট']
const CATEGORIES = ['শস্য ও ডাল','সবজি','মাছ','মাংস','দুধ ও ডিম','মসলা','মসলা ও রান্নার সামগ্রী','গ্যাস','যাতায়াত','অন্যান্য','অন্যান্য খরচ']

function todayLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function readList(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return Array.isArray(value) ? value : fallback
  } catch { return fallback }
}
function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
}
function newLine(item = {}) {
  return { id: makeId(), itemId: item.id || '', name: item.name || '', category: item.category || 'অন্যান্য', quantity: '', unit: item.unit || 'কেজি', price: '', note: '' }
}
function money(value) {
  return `৳${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

export default function MarketManagement() {
  const { t, tv, isEnglish } = useLanguage()
  const { showAlert, showConfirm, showPrompt } = useDialog()
  const buyerLabel = (name) => (name === STAFF_BUYER ? t('market.staff') : name)
  const [markets, setMarkets] = useState(() => readList(MARKET_KEY))
  const [items, setItems] = useState(() => {
    const saved = readList(ITEM_KEY, [])
    const byName = new Map()
    const removed = readList(REMOVED_KEY, [])
    for (const item of DEFAULT_ITEMS) if (!removed.includes(itemKey(item.name))) byName.set(itemKey(item.name), item)
    for (const item of saved) {
      const key = String(item.name || '').trim().toLowerCase()
      if (key) byName.set(key, { ...byName.get(key), ...item })
    }
    // the gas default unit changed from the old "cylinder" to "bottle": update saved copies the owner never edited
    const gasKey = itemKey('গ্যাস')
    const gas = byName.get(gasKey)
    if (gas && gas.unit === 'সিলিন্ডার') byName.set(gasKey, { ...gas, unit: 'বোতল' })
    return Array.from(byName.values())
  })
  const [managers, setManagers] = useState(() => readList(MANAGER_KEY))
  const [messData] = useMessData()
  const residentNames = useMemo(
    () => (messData.residents || []).filter(p => p?.status !== 'Inactive').map(p => p?.name || '').filter(Boolean),
    [messData.residents]
  )
  const [receipts, setReceipts] = useState([])
  const [date, setDate] = useState(todayLocal())
  const [forMonth, setForMonth] = useState('') // '' = same month as the date
  const [title, setTitle] = useState('')
  const [shop, setShop] = useState('')
  const [buyerNames, setBuyerNames] = useState([])
  const [paymentRows, setPaymentRows] = useState([])
  const [entryStatus, setEntryStatus] = useState('complete')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState([])
  const [draftLine, setDraftLine] = useState(() => newLine())
  const [editingLineId, setEditingLineId] = useState(null)
  const [itemSearch, setItemSearch] = useState('')
  const [files, setFiles] = useState([])
  const cameraInputRef = useRef(null)
  const { errors, fail, clear, reset: resetErrors, mark } = useFormErrors()
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [search, setSearch] = useState('')
  const [showAllDates, setShowAllDates] = useState(false)
  const [managerName, setManagerName] = useState('')
  const [showCatalog, setShowCatalog] = useState(false)
  const [showAllItems, setShowAllItems] = useState(false)
  const [catalogName, setCatalogName] = useState('')
  const [catalogCategory, setCatalogCategory] = useState('অন্যান্য')
  const [catalogUnit, setCatalogUnit] = useState('কেজি')

  useEffect(() => localStorage.setItem(MARKET_KEY, JSON.stringify(markets)), [markets])
  useEffect(() => localStorage.setItem(ITEM_KEY, JSON.stringify(items)), [items])
  useEffect(() => localStorage.setItem(MANAGER_KEY, JSON.stringify(managers)), [managers])
  useEffect(() => {
    let active = true
    getAllReceipts().then(data => { if (active) setReceipts(data || []) }).catch(() => {})
    return () => { active = false }
  }, [])

  const responsibleNames = useMemo(
    () => getMonthResponsibility(messData, (date || todayLocal()).slice(0, 7)).all.map(p => p.name),
    [messData, date]
  )
  const buyerOptions = useMemo(() => {
    const rest = Array.from(new Set([...residentNames, ...managers])).filter(n => !responsibleNames.includes(n)).sort((a,b) => a.localeCompare(b,'bn'))
    return [...responsibleNames, ...rest]
  }, [residentNames, managers, responsibleNames])
  const total = useMemo(() => lines.reduce((sum, line) => sum + (line.price !== '' && Number.isFinite(Number(line.price)) && Number(line.price) >= 0 ? Number(line.price) : 0), 0), [lines])
  const productTotal = useMemo(() => lines.filter(line => !['গ্যাস','যাতায়াত','অন্যান্য খরচ'].includes(line.category)).reduce((sum,line) => sum + (Number(line.price) || 0), 0), [lines])
  const extraTotal = total - productTotal
  const paidTotal = paymentRows.reduce((sum,row) => sum + (Number(row.amount) || 0), 0)
  const remainingPayment = total - paidTotal

  const filteredMarkets = useMemo(() => {
    const q = search.trim().toLowerCase()
    return markets.filter(m => {
      if (!showAllDates && m.date !== date) return false
      if (!q) return true
      const itemText = (m.items || []).map(i => `${i.name} ${i.category} ${i.note || ''}`).join(' ')
      return `${m.title || ''} ${m.shop || ''} ${m.buyer || ''} ${m.note || ''} ${m.date || ''} ${itemText}`.toLowerCase().includes(q)
    }).sort((a,b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
  }, [markets, search, date, showAllDates])

  function updateDraft(field, value) {
    setDraftLine(current => ({ ...current, [field]: value }))
  }
  function chooseItem(item) {
    setDraftLine(current => ({ ...current, itemId: item.id, name: item.name, category: item.category || 'অন্যান্য', unit: item.unit || 'কেজি' }))
    setItemSearch('')
  }
  function addDraftItemToCatalog() {
    const name = draftLine.name.trim()
    if (!name) return
    const existing = items.find(i => i.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      chooseItem(existing)
      return
    }
    const item = { id: makeId(), name, category: draftLine.category || 'অন্যান্য', unit: draftLine.unit || 'কেজি' }
    setItems(current => [item, ...current])
    setDraftLine(current => ({ ...current, itemId: item.id, name: item.name }))
    setItemSearch('')
  }
  function saveDraftLine() {
    const line = { ...draftLine, name: draftLine.name.trim(), quantity: Number(draftLine.quantity), price: Number(draftLine.price), lineTotal: Number(draftLine.price), rate: cleanRate(draftLine.rate) }
    if (
      fail({
        lineName: !line.name && t('form.required'),
        lineQty: !(line.quantity > 0) && t('form.positive'),
        linePrice: (draftLine.price === '' || !(line.price >= 0)) && t('form.required'),
      })
    ) {
      return
    }
    if (editingLineId) {
      setLines(current => current.map(item => item.id === editingLineId ? { ...line, id: editingLineId } : item))
    } else {
      setLines(current => [...current, { ...line, id: makeId() }])
    }
    setDraftLine(newLine())
    setEditingLineId(null)
    setItemSearch('')
  }
  function editSavedLine(line) {
    setDraftLine({ ...line, quantity: String(line.quantity ?? ''), price: String(line.price ?? ''), rate: String(line.rate ?? '') })
    setEditingLineId(line.id)
    setItemSearch(line.name || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function deleteSavedLine(id) {
    setLines(current => current.filter(line => line.id !== id))
    if (editingLineId === id) {
      setEditingLineId(null)
      setDraftLine(newLine())
      setItemSearch('')
    }
  }
  function cancelLineEdit() {
    setEditingLineId(null)
    setDraftLine(newLine())
    setItemSearch('')
  }
  function addManager() {
    const name = managerName.trim()
    if (!name || managers.some(m => m.toLowerCase() === name.toLowerCase())) return
    setManagers(current => [...current, name])
    setBuyerNames(current => current.includes(name) ? current : [...current, name])
    setManagerName('')
  }
  function addCatalog() {
    const name = catalogName.trim()
    if (!name) return
    if (items.some(i => i.name.toLowerCase() === name.toLowerCase())) { showAlert(t('market.itemExists')); return }
    setItems(current => [{ id: makeId(), name, category: catalogCategory, unit: catalogUnit }, ...current])
    setCatalogName('')
  }
  async function renameItem(item) {
    const name = await showPrompt(t('market.promptItem'), item.name)
    if (!name?.trim()) return
    markDefaultRemoved(item.name)
    setItems(current => current.map(i => i.id === item.id ? { ...i, name: name.trim() } : i))
  }
  async function deleteItem(item) {
    if (!(await showConfirm(t('market.confirmDeleteItem', { name: tv('marketItem', item.name) }), { danger: true }))) return
    markDefaultRemoved(item.name)
    setItems(current => current.filter(i => i.id !== item.id))
  }
  async function renameManager(oldName) {
    const name = await showPrompt(t('market.promptBuyer'), oldName)
    if (!name?.trim()) return
    setManagers(current => current.map(m => m === oldName ? name.trim() : m))
    setBuyerNames(current => current.map(n => n === oldName ? name.trim() : n))
  }
  async function deleteManager(name) {
    if (!(await showConfirm(t('market.confirmDeleteBuyer', { name: buyerLabel(name) }), { danger: true }))) return
    setManagers(current => current.filter(m => m !== name))
    setBuyerNames(current => current.filter(n => n !== name))
  }
  async function startEdit(market) {
    setEditingId(market.id); setTitle(market.title || ''); setShop(market.shop || '')
    setBuyerNames(Array.isArray(market.buyers) ? market.buyers : (market.buyer ? [market.buyer] : []))
    setPaymentRows(Array.isArray(market.payments) ? market.payments.map(r => ({ ...r })) : [])
    setEntryStatus(market.status || 'complete'); setDate(market.date || todayLocal()); setForMonth(market.forMonth || ''); setNote(market.note || '')
    if (market.items?.length) {
      setLines(market.items.map(i => ({ id: i.id || makeId(), itemId: i.itemId || '', name: i.name || '', category: i.category || 'অন্যান্য', quantity: i.quantity ?? '', unit: i.unit || 'কেজি', price: i.price ?? '', rate: i.rate ?? '', note: i.note || '' })))
    } else {
      setLines([{ ...newLine({ name: market.title || 'পুরোনো বাজারের হিসাব', category: 'অন্যান্য', unit: 'মোট' }), quantity: 1, price: Number(market.amount || 0), note: market.note || '' }])
    }
    setDraftLine(newLine()); setEditingLineId(null); setItemSearch('')
    setFiles([]); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function resetForm() {
    setEditingId(null); setTitle(''); setShop(''); setBuyerNames([]); setPaymentRows([]); setEntryStatus('complete'); setDate(todayLocal()); setForMonth(''); setNote('')
    setLines([]); setDraftLine(newLine()); setEditingLineId(null); setItemSearch(''); setFiles([]); resetErrors()
  }
  function handleSubmit(event) {
    event.preventDefault()
    const draftOpen = draftLine.name.trim() || draftLine.quantity !== '' || draftLine.price !== ''
    const badLine = lines.some(l => !l.name.trim() || !(Number(l.quantity) > 0) || l.price === '' || !(Number(l.price) >= 0))
    // checked in page order: date, buyers, items
    if (fail({
      date: !date && t('form.pickDate'),
      buyers: !buyerNames.length && t('market.redBuyer'),
      lines: draftOpen ? t('market.redDraft') : (!lines.length ? t('market.redNoLines') : (badLine && t('market.needAllLines'))),
    })) return
    setPreviewing(true)
  }
  async function confirmSave() {
    setPreviewing(false)
    setSaving(true)
    try {
      const marketId = editingId || makeId()
      const validLines = lines.map(l => ({ ...l, name: l.name.trim(), quantity: Number(l.quantity), price: Number(l.price), lineTotal: Number(l.price), rate: cleanRate(l.rate) }))
      const market = {
        id: marketId,
        title: title.trim() || validLines.map(i => i.name).slice(0,3).join(', '),
        shop: shop.trim(), buyer: buyerNames.join(', '), buyers: buyerNames,
        payments: paymentRows.map(r => ({ ...r, amount: Number(r.amount) || 0 })),
        status: entryStatus, amount: total, date, forMonth: forMonth && forMonth !== date.slice(0, 7) ? forMonth : '', note: note.trim(), items: validLines,
        createdAt: editingId ? (markets.find(m => m.id === editingId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
      }
      setMarkets(current => editingId ? current.map(m => {
        if (m.id !== editingId) return m
        const changed = Number(m.amount || 0) !== Number(market.amount || 0) || JSON.stringify(m.items || []) !== JSON.stringify(market.items || [])
        const history = [...(m.editHistory || [])]
        if (changed) history.push({ at: new Date().toISOString(), oldAmount: Number(m.amount || 0), newAmount: Number(market.amount || 0), note: 'বাজারের হিসাব সংশোধন' })
        return { ...m, ...market, editHistory: history }
      }) : [market, ...current])
      if (editingId) {
        const linked = (await getAllReceipts().catch(() => [])).filter(r => r.marketId === marketId)
        for (const receipt of linked) if (receipt.date !== date) await saveReceipt({ ...receipt, date })
      }
      for (const original of files) { const file = await compressImage(original); await saveReceipt({ id: makeId(), marketId, date, name: file.name, type: file.type, size: file.size, file, uploadedAt: new Date().toISOString() }) }
      setReceipts(await getAllReceipts().catch(() => []))
      resetForm()
      showAlert(t('market.saved'))
    } catch (error) {
      console.error(error); showAlert(t('market.saveFailed'))
    } finally { setSaving(false) }
  }
  async function removeMarket(market) {
    if (!(await showConfirm(t('market.confirmDeleteMarket'), { danger: true }))) return
    const linked = (await getAllReceipts().catch(() => [])).filter(r => r.marketId === market.id)
    for (const receipt of linked) await deleteReceipt(receipt.id).catch(() => {})
    setMarkets(current => current.filter(m => m.id !== market.id))
    setReceipts(await getAllReceipts().catch(() => []))
    if (editingId === market.id) resetForm()
  }
  function openReceipt(receipt) {
    if (!receipt.file) return
    const url = URL.createObjectURL(receipt.file)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  const filteredCatalogItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    return items.filter(item => !q || `${item.name} ${tv('marketItem', item.name)} ${item.category || ''} ${tv('marketCategory', item.category || '')}`.toLowerCase().includes(q))
  }, [items, itemSearch, tv])

  // Quick row: the items bought most often (from saved records), topped up with the first catalog items.
  const quickItems = useMemo(() => {
    const counts = {}
    markets.forEach(market => (market.items || []).forEach(line => {
      const key = (line.name || '').trim()
      if (key) counts[key] = (counts[key] || 0) + 1
    }))
    const popular = items.filter(item => counts[item.name]).sort((a, b) => counts[b.name] - counts[a.name]).slice(0, 10)
    const rest = items.filter(item => !popular.includes(item)).slice(0, Math.max(0, 10 - popular.length))
    return [...popular, ...rest]
  }, [markets, items])
  const buyerChipNames = Array.from(new Set([...responsibleNames, ...buyerNames, STAFF_BUYER]))
  const selectedCatalogItem = items.find(item => item.id === draftLine.itemId)
  const priceHint = comparePrice(markets, draftLine, editingId)
  const stepNumber = (n) => (isEnglish ? String(n) : ['', '১', '২', '৩', '৪'][n])
  const showFullItemList = showAllItems || itemSearch.trim() !== ''

  return (
    <div className="resident-page">
      {previewing && (
        <div className="resident-modal-backdrop">
          <div className="resident-modal" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <h3>{t('market.previewHeading')}</h3>
            <p style={{ margin: 0, color: '#667085', fontSize: 13 }}>{t('market.previewHint')}</p>
            <div style={{ fontSize: 14, lineHeight: 1.7 }}>
              <div><strong>{title.trim() || lines.map(l => tv('marketItem', l.name.trim())).slice(0, 3).join(', ')}</strong> · {date}</div>
              {shop.trim() && <div>{t('market.shopLabel')}: {shop.trim()}</div>}
              <div>{t('market.previewBuyers')}: {buyerNames.map(buyerLabel).join(', ')}</div>
              <ol style={{ margin: '8px 0', paddingLeft: 20 }}>
                {lines.map(line => (
                  <li key={line.id}>{tv('marketItem', line.name)} ({line.quantity} {tv('unit', line.unit)}) — {money(line.price)}{shownRate(line) !== null ? ` · ${money(shownRate(line))}/${tv('unit', line.unit)}` : ''}</li>
                ))}
              </ol>
              <div><strong>{t('market.previewTotal')}: {money(total)}</strong></div>
              <div>{t('market.previewReceipts', { count: files.length })}</div>
            </div>
            <div className="resident-actions">
              <button type="button" className="primary-button" onClick={confirmSave}>{t('market.previewConfirm')}</button>
              <button type="button" onClick={() => setPreviewing(false)}>{t('market.previewBack')}</button>
            </div>
          </div>
        </div>
      )}
      <div className="resident-panel">
        <h2>{editingId ? t('market.formEditTitle') : t('market.formAddTitle')}</h2>
        <form onSubmit={handleSubmit} noValidate>
          <div className="mk-step">
            <div className="mk-step-title">{t('market.infoTitle')}</div>
            <label className="mk-field">{t('market.titleLabel')}<input value={title} onChange={e => setTitle(e.target.value)} placeholder={t('market.titlePlaceholder')} /></label>
            <label className="mk-field">{t('market.shopLabel')}<input value={shop} onChange={e => setShop(e.target.value)} placeholder={t('market.shopPlaceholder')} /></label>
            <label className="mk-field">{t('market.date')}<Req /><input {...mark('date')} type="date" value={date} onChange={e => { setDate(e.target.value); clear('date') }} /></label>
            <FieldError message={errors.date} />
            <label className="mk-field">{t('market.forMonth')}
              <input type="month" value={forMonth || date.slice(0, 7)} onChange={e => setForMonth(e.target.value)} />
            </label>
            {forMonth && forMonth !== date.slice(0, 7)
              ? <div className="price-hint price-hint-warn" role="status">{t('market.forMonthNote', { month: forMonth })}</div>
              : <small className="dash-muted">{t('market.forMonthHint')}</small>}
          </div>

          <div className="mk-step" {...(errors.buyers ? { 'data-error': 'true', className: 'mk-step field-error-box' } : {})}>
            <div className="mk-step-title">{t('market.buyersLabel')}<Req /></div>
            <div className="mk-chips">
              {buyerChipNames.map(name => (
                <button
                  key={name}
                  type="button"
                  className={`mk-chip${buyerNames.includes(name) ? ' on' : ''}`}
                  onClick={() => { clear('buyers'); setBuyerNames(current => current.includes(name) ? current.filter(n => n !== name) : [...current, name]) }}
                >
                  {responsibleNames.includes(name) ? '★ ' : ''}{buyerLabel(name)}
                </button>
              ))}
            </div>
            <label className="mk-field">
              <select value="" onChange={e => { const name = e.target.value; if (name) setBuyerNames(current => current.includes(name) ? current : [...current, name]) }}>
                <option value="">{t('market.selectBuyer')}</option>
                {buyerOptions.filter(n => !buyerNames.includes(n)).map(name => <option key={name} value={name}>{responsibleNames.includes(name) ? t('market.responsibleTag') : ''}{buyerLabel(name)}{managers.includes(name) && !residentNames.includes(name) ? t('market.manualTag') : ''}</option>)}
              </select>
            </label>
            <FieldError message={errors.buyers} />
            <div className="resident-actions" style={{ marginTop: 10 }}>
              <input value={managerName} onChange={e => setManagerName(e.target.value)} placeholder={t('market.newBuyerPlaceholder')} />
              <button type="button" className="text-button" onClick={addManager}>{t('market.addBuyer')}</button>
              <button type="button" className="text-button" onClick={() => setShowCatalog(v => !v)}>{showCatalog ? t('market.closeCatalog') : t('market.manageCatalog')}</button>
            </div>
          </div>

          <h3 style={{ marginTop: 20 }}>{t('market.itemsHeading')}<Req /></h3>
          <div className="mk-entry" {...(errors.lines ? { 'data-error': 'true', style: { borderColor: '#d92d20' } } : {})}>
            <FieldError message={errors.lines} />
            <h3 style={{ margin: 0 }}>{editingLineId ? t('market.lineEditTitle') : t('market.lineAddTitle')}</h3>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">{stepNumber(1)}</span>{t('market.step1')}</div>
              <input
                className="mk-input"
                value={itemSearch}
                onChange={e => { setItemSearch(e.target.value); updateDraft('name', e.target.value); updateDraft('itemId', '') }}
                placeholder={t('market.searchProductPlaceholder')}
              />
              {showFullItemList ? (
                <div className="mk-grid">
                  {filteredCatalogItems.map(item => (
                    <button key={item.id} type="button" className={`mk-chip${draftLine.itemId === item.id ? ' on' : ''}`} onClick={() => chooseItem(item)}>
                      {tv('marketItem', item.name)}
                    </button>
                  ))}
                  {filteredCatalogItems.length === 0 && <p>{t('market.noNameFound')}</p>}
                </div>
              ) : (
                <>
                  <div className="mk-quick-label">{t('market.quickItems')}</div>
                  <div className="mk-chips mk-chips-scroll">
                    {quickItems.map(item => (
                      <button key={item.id} type="button" className={`mk-chip${draftLine.itemId === item.id ? ' on' : ''}`} onClick={() => chooseItem(item)}>
                        {tv('marketItem', item.name)}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button type="button" className="mk-toggle" onClick={() => setShowAllItems(v => !v)}>
                {showAllItems ? t('market.hideAllItems') : t('market.showAllItems', { count: items.length })}
              </button>
              <label className="mk-field">{t('market.selectedItem')}
                <input {...mark('lineName')} value={draftLine.name} onChange={e => { updateDraft('name', e.target.value); updateDraft('itemId', ''); clear('lineName'); clear('lines') }} placeholder={t('market.productNamePlaceholder')} />
              </label>
              <FieldError message={errors.lineName} />
              {selectedCatalogItem && (
                <button type="button" className="mk-edit-name" onClick={() => renameItem(selectedCatalogItem)}>
                  {t('market.editNameBtn', { name: tv('marketItem', selectedCatalogItem.name) })}
                </button>
              )}
              {draftLine.name.trim() && !items.some(item => item.name.toLowerCase() === draftLine.name.trim().toLowerCase()) &&
                <button type="button" onClick={addDraftItemToCatalog} className="mk-add-item">
                  {t('market.addProductToList', { name: draftLine.name })}
                </button>}
            </div>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">{stepNumber(2)}</span>{t('market.step2')}</div>
              <input {...mark('lineQty', 'mk-input')} type="number" min="0.001" step="any" value={draftLine.quantity} onChange={e => { updateDraft('quantity', e.target.value); clear('lineQty'); clear('lines') }} placeholder={t('market.quantityPlaceholder')} />
              <FieldError message={errors.lineQty} />
              <div className="mk-chips mk-chips-scroll" style={{ marginTop: 10 }}>
                {UNITS.map(unit => (
                  <button key={unit} type="button" className={`mk-chip${draftLine.unit === unit ? ' on' : ''}`} onClick={() => updateDraft('unit', unit)}>
                    {tv('unit', unit)}
                  </button>
                ))}
              </div>
            </div>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">{stepNumber(3)}</span>{t('market.step3')}</div>
              <input {...mark('linePrice', 'mk-input')} type="number" min="0" step="any" value={draftLine.price} onChange={e => { updateDraft('price', e.target.value); clear('linePrice'); clear('lines') }} placeholder={t('market.lineTotalPlaceholder')} />
              <FieldError message={errors.linePrice} />
              <div className="mk-rate">
                <label htmlFor="mk-rate-input">{t('market.ratePer', { unit: tv('unit', draftLine.unit) })}</label>
                <input id="mk-rate-input" type="number" min="0" step="any" inputMode="decimal" value={draftLine.rate ?? ''}
                  onChange={e => updateDraft('rate', e.target.value)}
                  placeholder={unitRate(draftLine.quantity, draftLine.price) === null ? '—' : String(unitRate(draftLine.quantity, draftLine.price))} />
              </div>
              <small className="dash-muted">{t('market.rateHint')}</small>
              {priceHint && (
                <div className={`price-hint${priceHint.jump ? ' price-hint-warn' : ''}`} role="status">
                  {t(priceHint.jump ? 'market.priceJump' : 'market.priceLast', {
                    last: money(Math.round(priceHint.last.unitPrice * 100) / 100),
                    now: money(Math.round(priceHint.unitPrice * 100) / 100),
                    unit: tv('unit', priceHint.last.unit),
                    date: priceHint.last.date,
                    pct: `${priceHint.change > 0 ? '+' : '−'}${Math.round(Math.abs(priceHint.change) * 100)}%`,
                  })}
                </div>
              )}
            </div>

            <div className="mk-step">
              <div className="mk-step-title"><span className="mk-num">{stepNumber(4)}</span>{t('market.step4')}</div>
              <label className="mk-field">{t('market.category')}
                <select value={draftLine.category} onChange={e => updateDraft('category', e.target.value)}>
                  {CATEGORIES.map(category => <option key={category} value={category}>{tv('marketCategory', category)}</option>)}
                </select>
              </label>
              <label className="mk-field">{t('market.lineNote')}
                <input value={draftLine.note} onChange={e => updateDraft('note', e.target.value)} placeholder={t('market.lineNotePlaceholder')} />
              </label>
            </div>

            {draftLine.price !== '' && <button type="button" className="primary-button" onClick={saveDraftLine} disabled={!draftLine.name.trim() || !(Number(draftLine.quantity) > 0) || !(Number(draftLine.price) >= 0)}>
              {editingLineId ? t('market.saveLineEdit') : t('market.saveLine')}
            </button>}
            {editingLineId && <button type="button" className="text-button" onClick={cancelLineEdit}>{t('market.cancelLineEdit')}</button>}
          </div>

          <div className="resident-panel" style={{ marginTop: 14 }}>
            <h3>{t('market.summaryCount', { count: lines.length })}</h3>
            {lines.length === 0 && <p>{t('market.noLinesYet')}</p>}
            <div style={{ display: 'grid', gap: 8 }}>
              {lines.map((line, index) => (
                <div key={line.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: '1px solid #dbe3ec', borderRadius: 12, padding: 12, background: '#fff' }}>
                  <div style={{ flex: '1 1 180px' }}>
                    <strong>{index + 1}. {tv('marketItem', line.name)}</strong>
                    <div style={{ color: '#64748b', fontSize: 13 }}>{line.quantity} {tv('unit', line.unit)}{shownRate(line) !== null ? ` · ${money(shownRate(line))}/${tv('unit', line.unit)}` : ''}{line.note ? ` · ${line.note}` : ''}</div>
                  </div>
                  <strong style={{ color: '#11796f' }}>{money(line.price)}</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="text-button" onClick={() => editSavedLine(line)}>{t('common.edit')}</button>
                    <button type="button" className="delete-button" onClick={() => deleteSavedLine(line.id)}>{t('common.delete')}</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="resident-actions" style={{ marginTop: 10, flexWrap: 'wrap' }}>
            <button type="button" className="text-button" onClick={() => setLines(current => [...current, newLine()])}>{t('market.addMoreLine')}</button>
            <button type="button" className="text-button" onClick={() => {
              const previous = [...markets].sort((a,b) => (b.date || '').localeCompare(a.date || ''))[0]
              if (!previous?.items?.length) { showAlert(t('market.nothingToCopy')); return }
              setLines(previous.items.map(i => ({ ...i, id: makeId(), quantity: i.quantity ?? '', price: i.price ?? '', note: i.note || '' }))); setDraftLine(newLine()); setEditingLineId(null)
              showAlert(t('market.copied'))
            }}>{t('market.copyPrevious')}</button>
            <label>{t('market.entryStatus')}<select value={entryStatus} onChange={e => setEntryStatus(e.target.value)}><option value="complete">{t('market.statusComplete')}</option><option value="draft">{t('market.statusDraft')}</option></select></label>
          </div>
          <div className="resident-stat-card" style={{ marginTop: 12 }}>
            <strong>{t('market.marketTotal')}: {money(total)}</strong>
            <p>{t('market.totalHint')}</p>
          </div>
          {lines.length > 0 && (
            <div className="mk-preview-top">
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? t('market.saving') : editingId ? t('market.previewEdit') : t('market.previewAdd')}
              </button>
            </div>
          )}
          <div className="resident-panel" style={{ marginTop: 14 }}>
            <h3>{t('market.summaryHeading')}</h3>
            <div className="resident-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span>{t('market.totalItems')}: {lines.length}</span><span>{t('market.productCost')}: {money(productTotal)}</span><span>{t('market.extraCost')}: {money(extraTotal)}</span></div>
            <h2 style={{ textAlign: 'right' }}>{t('market.grandTotal')}: {money(total)}</h2>
            <h3>{t('market.whoPaid')}</h3>
            {buyerNames.map(name => {
              const row = paymentRows.find(p => p.name === name) || { name, amount: '' }
              return <div key={name} className="resident-actions"><span>{buyerLabel(name)}</span><input type="number" min="0" step="any" value={row.amount} placeholder={t('market.paidPlaceholder')} onChange={e => setPaymentRows(current => current.some(p => p.name === name) ? current.map(p => p.name === name ? { ...p, amount: e.target.value } : p) : [...current, { name, amount: e.target.value }])} /></div>
            })}
            <div className="resident-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span>{t('market.paidTotal')}: {money(paidTotal)}</span><span>{t('market.remaining')}: {money(remainingPayment)}</span></div>
          </div>
          <label style={{ display: 'block', marginTop: 12 }}>{t('market.overallNote')}<textarea value={note} onChange={e => setNote(e.target.value)} rows="2" placeholder={t('market.overallNotePlaceholder')} /></label>
          <label style={{ display: 'block', marginTop: 12 }}>{t('market.receiptLabel')}<input type="file" accept="image/*,application/pdf" multiple onChange={e => { const picked = Array.from(e.target.files || []); setFiles(current => [...current, ...picked]); e.target.value = '' }} /></label>
          <div className="resident-actions" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => cameraInputRef.current?.click()}>{t('market.takePhoto')}</button>
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={e => { const picked = Array.from(e.target.files || []); setFiles(current => [...current, ...picked]); e.target.value = '' }} />
          </div>
          <small>{t('market.photoHint')}</small>
          {files.length > 0 && <p>{t('market.filesSelected', { count: files.length })}</p>}
          {files.map((file, index) => <div key={`${file.name}-${index}`} className="resident-actions" style={{ justifyContent: 'space-between' }}><span>{file.name} · {Math.max(1, Math.round(file.size / 1024))} KB</span><button type="button" className="text-button" onClick={() => setFiles(current => current.filter((_, i) => i !== index))}>{t('market.removeFile')}</button></div>)}
          <div className="resident-actions" style={{ marginTop: 14 }}><button type="submit" className="primary-button" disabled={saving}>{saving ? t('market.saving') : editingId ? t('market.previewEdit') : t('market.previewAdd')}</button>{editingId && <button type="button" className="text-button" onClick={resetForm}>{t('market.cancelLineEdit')}</button>}</div>
        </form>
      </div>

      {showCatalog && <div className="resident-panel">
        <h2>{t('market.catalogTitle')}</h2>
        <h3>{t('market.catalogAddHeading')}</h3>
        <div className="resident-form-grid">
          <label>{t('common.name')}<input value={catalogName} onChange={e => setCatalogName(e.target.value)} /></label>
          <label>{t('market.category')}<select value={catalogCategory} onChange={e => setCatalogCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{tv('marketCategory', c)}</option>)}</select></label>
          <label>{t('market.unit')}<select value={catalogUnit} onChange={e => setCatalogUnit(e.target.value)}>{UNITS.map(u => <option key={u} value={u}>{tv('unit', u)}</option>)}</select></label>
          <button type="button" className="text-button" onClick={addCatalog} disabled={!catalogName.trim()}>{t('market.addToList')}</button>
        </div>
        <h3 style={{ marginTop: 16 }}>{t('market.itemListHeading', { count: items.length })}</h3>
        <div className="history-table"><table><thead><tr><th>{t('market.colItem')}</th><th>{t('market.category')}</th><th>{t('market.unit')}</th><th>{t('market.colWork')}</th></tr></thead><tbody>
          {items.map(item => <tr key={item.id}><td>{tv('marketItem', item.name)}</td><td>{tv('marketCategory', item.category)}</td><td>{tv('unit', item.unit)}</td><td><button type="button" className="text-button" onClick={() => renameItem(item)}>{t('market.rename')}</button> <button type="button" className="delete-button" onClick={() => deleteItem(item)}>{t('common.delete')}</button></td></tr>)}
        </tbody></table></div>
        <h3 style={{ marginTop: 16 }}>{t('market.residentNames', { count: residentNames.length })}</h3>
        <p>{t('market.residentNamesHint')}</p>
        <div className="resident-actions" style={{ flexWrap: 'wrap' }}>{residentNames.map(name => <span key={name}>{name}</span>)}</div>
        <h3 style={{ marginTop: 16 }}>{t('market.manualBuyers', { count: managers.length })}</h3>
        {managers.map(name => <div key={name} className="resident-actions"><span>{buyerLabel(name)}</span><button type="button" className="text-button" onClick={() => renameManager(name)}>{t('market.rename')}</button><button type="button" className="delete-button" onClick={() => deleteManager(name)}>{t('common.delete')}</button></div>)}
      </div>}

      <div className="resident-panel">
        <h2>{t('market.listTitle')}</h2>
        <div className="resident-form-grid">
          <label>{t('market.date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label>{t('market.search')}<input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('market.searchPlaceholder')} /></label>
        </div>
        <label style={{ display: 'block', marginTop: 10 }}><input type="checkbox" checked={showAllDates} onChange={e => setShowAllDates(e.target.checked)} /> {t('market.showAllDates')}</label>
        <p>{t('market.countTotal', { count: filteredMarkets.length, total: money(filteredMarkets.reduce((s,m) => s + Number(m.amount || 0), 0)) })}</p>
        <div className="history-table" style={{ overflowX: 'auto' }}><table>
          <thead><tr><th>{t('market.date')}</th><th>{t('market.colMarket')}</th><th>{t('market.colBuyer')}</th><th>{t('market.colShop')}</th><th>{t('market.colItems')}</th><th>{t('market.colTotal')}</th><th>{t('market.colReceipt')}</th><th>{t('market.colWork')}</th></tr></thead>
          <tbody>
            {filteredMarkets.map(market => {
              const linked = receipts.filter(r => r.marketId === market.id)
              return <tr key={market.id}><td>{market.date}{market.forMonth && market.forMonth !== String(market.date).slice(0, 7) ? <div><small>{t('market.countedIn', { month: market.forMonth })}</small></div> : null}</td><td>{market.title}{market.status === 'draft' ? t('market.draftTag') : ''}</td><td>{(market.buyers || (market.buyer ? [market.buyer] : [])).map(buyerLabel).join(', ') || '—'}</td><td>{market.shop || '—'}</td><td>{market.items?.length ? market.items.map(i => `${tv('marketItem', i.name)} (${i.quantity} ${tv('unit', i.unit)})`).join(', ') : t('market.oldRecord')}</td><td>{money(market.amount)}{market.editHistory?.length ? <div><small>{t('market.editedTimes', { count: market.editHistory.length })}</small></div> : null}</td><td>{linked.map(r => <button key={r.id} type="button" className="text-button" onClick={() => openReceipt(r)}>{r.name || t('market.openReceipt')}</button>)}</td><td><button type="button" className="text-button" onClick={() => startEdit(market)}>{t('common.edit')}</button> <button type="button" className="delete-button" onClick={() => removeMarket(market)}>{t('common.delete')}</button></td></tr>
            })}
            {filteredMarkets.length === 0 && <tr><td colSpan="8">{t('market.empty')}</td></tr>}
          </tbody>
        </table></div>
      </div>
    </div>
  )
}
