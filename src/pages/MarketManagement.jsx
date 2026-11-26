import { useEffect, useMemo, useState } from 'react'
import {
  saveReceipt,
  getAllReceipts,
  deleteReceipt,
} from '../services/receiptStorage.js'

const MARKET_KEY = 'nargis-mess-market-v1'
const ITEM_KEY = 'nargis-mess-item-catalog-v1'
const MANAGER_KEY = 'nargis-mess-manager-list-v1'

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
  ['নুডলস','অন্যান্য','প্যাকেট'],['সাবান','অন্যান্য','পিস'],['গ্যাস','গ্যাস','সিলিন্ডার'],
  ['বাজারে যাতায়াত','যাতায়াত','ট্রিপ'],['বাজার বহন/রিকশা','যাতায়াত','ট্রিপ'],['অন্যান্য খরচ','অন্যান্য খরচ','টাকা'],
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
  const [markets, setMarkets] = useState(() => readList(MARKET_KEY))
  const [items, setItems] = useState(() => {
    const saved = readList(ITEM_KEY, [])
    const byName = new Map()
    for (const item of DEFAULT_ITEMS) byName.set(String(item.name || '').trim().toLowerCase(), item)
    for (const item of saved) {
      const key = String(item.name || '').trim().toLowerCase()
      if (key) byName.set(key, { ...byName.get(key), ...item })
    }
    return Array.from(byName.values())
  })
  const [managers, setManagers] = useState(() => readList(MANAGER_KEY))
  const [residentNames, setResidentNames] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem('nargis-mess-data-v1') || '{}')
      return (Array.isArray(data.residents) ? data.residents : []).map(p => p?.name || p?.fullName || p?.residentName || '').filter(Boolean)
    } catch { return [] }
  })
  const [receipts, setReceipts] = useState([])
  const [date, setDate] = useState(todayLocal())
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
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [showAllDates, setShowAllDates] = useState(false)
  const [managerName, setManagerName] = useState('')
  const [showCatalog, setShowCatalog] = useState(false)
  const [catalogName, setCatalogName] = useState('')
  const [catalogCategory, setCatalogCategory] = useState('অন্যান্য')
  const [catalogUnit, setCatalogUnit] = useState('কেজি')

  useEffect(() => localStorage.setItem(MARKET_KEY, JSON.stringify(markets)), [markets])
  useEffect(() => localStorage.setItem(ITEM_KEY, JSON.stringify(items)), [items])
  useEffect(() => localStorage.setItem(MANAGER_KEY, JSON.stringify(managers)), [managers])
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem('nargis-mess-data-v1') || '{}')
      setResidentNames((Array.isArray(data.residents) ? data.residents : []).map(p => p?.name || p?.fullName || p?.residentName || '').filter(Boolean))
    } catch { setResidentNames([]) }
  }, [])
  useEffect(() => {
    let active = true
    getAllReceipts().then(data => { if (active) setReceipts(data || []) }).catch(() => {})
    return () => { active = false }
  }, [])

  const buyerOptions = useMemo(() => Array.from(new Set([...residentNames, ...managers])).sort((a,b) => a.localeCompare(b,'bn')), [residentNames, managers])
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
    const line = { ...draftLine, name: draftLine.name.trim(), quantity: Number(draftLine.quantity), price: Number(draftLine.price), lineTotal: Number(draftLine.price) }
    if (!line.name || !(line.quantity > 0) || draftLine.price === '' || !(line.price >= 0)) {
      window.alert('আইটেমের নাম, পরিমাণ এবং মোট টাকা লিখুন।')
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
    setDraftLine({ ...line, quantity: String(line.quantity ?? ''), price: String(line.price ?? '') })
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
    if (items.some(i => i.name.toLowerCase() === name.toLowerCase())) { window.alert('এই আইটেমটি তালিকায় আছে।'); return }
    setItems(current => [{ id: makeId(), name, category: catalogCategory, unit: catalogUnit }, ...current])
    setCatalogName('')
  }
  function renameItem(item) {
    const name = window.prompt('নতুন আইটেমের নাম লিখুন', item.name)
    if (!name?.trim()) return
    setItems(current => current.map(i => i.id === item.id ? { ...i, name: name.trim() } : i))
  }
  function deleteItem(item) {
    if (!window.confirm(`“${item.name}” আইটেমটি তালিকা থেকে মুছবেন?`)) return
    setItems(current => current.filter(i => i.id !== item.id))
  }
  function renameManager(oldName) {
    const name = window.prompt('বাজারকারীর নতুন নাম লিখুন', oldName)
    if (!name?.trim()) return
    setManagers(current => current.map(m => m === oldName ? name.trim() : m))
    setBuyerNames(current => current.map(n => n === oldName ? name.trim() : n))
  }
  function deleteManager(name) {
    if (!window.confirm(`“${name}” বাজারকারীকে তালিকা থেকে মুছবেন?`)) return
    setManagers(current => current.filter(m => m !== name))
    setBuyerNames(current => current.filter(n => n !== name))
  }
  async function startEdit(market) {
    setEditingId(market.id); setTitle(market.title || ''); setShop(market.shop || '')
    setBuyerNames(Array.isArray(market.buyers) ? market.buyers : (market.buyer ? [market.buyer] : []))
    setPaymentRows(Array.isArray(market.payments) ? market.payments.map(r => ({ ...r })) : [])
    setEntryStatus(market.status || 'complete'); setDate(market.date || todayLocal()); setNote(market.note || '')
    if (market.items?.length) {
      setLines(market.items.map(i => ({ id: i.id || makeId(), itemId: i.itemId || '', name: i.name || '', category: i.category || 'অন্যান্য', quantity: i.quantity ?? '', unit: i.unit || 'কেজি', price: i.price ?? '', note: i.note || '' })))
    } else {
      setLines([{ ...newLine({ name: market.title || 'পুরোনো বাজারের হিসাব', category: 'অন্যান্য', unit: 'মোট' }), quantity: 1, price: Number(market.amount || 0), note: market.note || '' }])
    }
    setDraftLine(newLine()); setEditingLineId(null); setItemSearch('')
    setFiles([]); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function resetForm() {
    setEditingId(null); setTitle(''); setShop(''); setBuyerNames([]); setPaymentRows([]); setEntryStatus('complete'); setDate(todayLocal()); setNote('')
    setLines([]); setDraftLine(newLine()); setEditingLineId(null); setItemSearch(''); setFiles([])
  }
  async function handleSubmit(event) {
    event.preventDefault()
    if (draftLine.name.trim() || draftLine.quantity !== '' || draftLine.price !== '') { window.alert('বর্তমান আইটেমটি আগে “আইটেম সেভ করুন” বাটনে যোগ করুন।'); return }
    if (!lines.length || lines.some(l => !l.name.trim() || !(Number(l.quantity) > 0) || l.price === '' || !(Number(l.price) >= 0)) || !buyerNames.length) {
      window.alert('প্রতিটি আইটেমের নাম, পরিমাণ ও মোট টাকা লিখুন এবং কে/কারা বাজার করেছে নির্বাচন করুন।')
      return
    }
    setSaving(true)
    try {
      const marketId = editingId || makeId()
      const validLines = lines.map(l => ({ ...l, name: l.name.trim(), quantity: Number(l.quantity), price: Number(l.price), lineTotal: Number(l.price) }))
      const market = {
        id: marketId,
        title: title.trim() || validLines.map(i => i.name).slice(0,3).join(', '),
        shop: shop.trim(), buyer: buyerNames.join(', '), buyers: buyerNames,
        payments: paymentRows.map(r => ({ ...r, amount: Number(r.amount) || 0 })),
        status: entryStatus, amount: total, date, note: note.trim(), items: validLines,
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
      for (const file of files) await saveReceipt({ id: makeId(), marketId, date, name: file.name, type: file.type, size: file.size, file, uploadedAt: new Date().toISOString() })
      setReceipts(await getAllReceipts().catch(() => []))
      resetForm()
      window.alert('বাজারের হিসাব সংরক্ষণ হয়েছে।')
    } catch (error) {
      console.error(error); window.alert('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।')
    } finally { setSaving(false) }
  }
  async function removeMarket(market) {
    if (!window.confirm('এই বাজারের হিসাব ও এর সঙ্গে যুক্ত রসিদ মুছবেন?')) return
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
    return items.filter(item => !q || `${item.name} ${item.category || ''}`.toLowerCase().includes(q))
  }, [items, itemSearch])

  return (
    <div className="resident-page">
      <div className="resident-panel">
        <h2>{editingId ? 'বাজারের হিসাব এডিট' : 'নতুন বাজারের হিসাব'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="resident-form-grid">
            <label>বাজারের বিবরণ<input value={title} onChange={e => setTitle(e.target.value)} placeholder="যেমন: সকালের বাজার" /></label>
            <label>দোকান / বাজারের নাম<input value={shop} onChange={e => setShop(e.target.value)} placeholder="দোকানের নাম" /></label>
            <label>তারিখ<input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
            <label>কে / কারা বাজার করেছে? (একাধিক নির্বাচন)
              <select value="" onChange={e => { const name = e.target.value; if (name) setBuyerNames(current => current.includes(name) ? current : [...current, name]) }}>
                <option value="">Resident / বাজারকারী নির্বাচন করুন</option>
                {buyerOptions.filter(n => !buyerNames.includes(n)).map(name => <option key={name} value={name}>{name}{managers.includes(name) && !residentNames.includes(name) ? ' · ম্যানুয়াল' : ''}</option>)}
                {!buyerOptions.includes('হোস্টেল বুয়া / স্টাফ') && !buyerNames.includes('হোস্টেল বুয়া / স্টাফ') && <option value="হোস্টেল বুয়া / স্টাফ">হোস্টেল বুয়া / স্টাফ</option>}
              </select>
            </label>
          </div>
          <div className="resident-actions" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            {buyerNames.map(name => <span key={name} style={{ border: '1px solid #ccc', borderRadius: 16, padding: '4px 10px' }}>{name} <button type="button" onClick={() => setBuyerNames(c => c.filter(n => n !== name))}>×</button></span>)}
          </div>
          <div className="resident-actions" style={{ marginTop: 10 }}>
            <input value={managerName} onChange={e => setManagerName(e.target.value)} placeholder="নতুন বাজারকারীর নাম" />
            <button type="button" className="text-button" onClick={addManager}>বাজারকারী যোগ</button>
            <button type="button" className="text-button" onClick={() => setShowCatalog(v => !v)}>{showCatalog ? 'তালিকা বন্ধ' : 'আইটেম / বাজারকারী তালিকা পরিচালনা'}</button>
          </div>

          <h3 style={{ marginTop: 20 }}>বাজারের আইটেম</h3>
          <div className="resident-panel" style={{ background: '#f8fafc', marginBottom: 14 }}>
            <label style={{ display: 'block', fontWeight: 700 }}>প্রোডাক্টের নাম খুঁজুন</label>
            <input
              value={itemSearch}
              onChange={e => { setItemSearch(e.target.value); updateDraft('name', e.target.value); updateDraft('itemId', '') }}
              placeholder="নাম লিখে সার্চ করুন, অথবা নিচের তালিকা থেকে বেছে নিন"
              style={{ width: '100%', boxSizing: 'border-box', padding: 13, fontSize: 17, marginTop: 8, borderRadius: 10 }}
            />
            <p style={{ margin: '8px 0', color: '#64748b' }}>প্রোডাক্ট তালিকা: {filteredCatalogItems.length}টি। নামের উপর চাপ দিলে এন্ট্রি ফর্মে আসবে।</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 8, maxHeight: 420, overflowY: 'auto', padding: 2 }}>
              {filteredCatalogItems.map(item => (
                <button key={item.id} type="button" onClick={() => chooseItem(item)}
                  style={{ textAlign: 'center', padding: '10px 8px', border: draftLine.itemId === item.id ? '2px solid #11796f' : '1px solid #d5deea', borderRadius: 10, background: draftLine.itemId === item.id ? '#e2f5ef' : '#fff', color: '#253247', fontWeight: 700, minHeight: 44 }}>
                  {item.name}
                </button>
              ))}
              {filteredCatalogItems.length === 0 && <p>কোনো নাম পাওয়া যায়নি। নতুন নাম লিখে তালিকায় যোগ করতে পারবেন।</p>}
            </div>
            {draftLine.name.trim() && !items.some(item => item.name.toLowerCase() === draftLine.name.trim().toLowerCase()) &&
              <button type="button" onClick={addDraftItemToCatalog} style={{ marginTop: 10, border: 0, borderRadius: 10, padding: '10px 14px', background: '#fff1c7', color: '#8a430d', fontWeight: 700 }}>
                “{draftLine.name}” প্রোডাক্ট তালিকায় যোগ করুন
              </button>}
          </div>

          <div style={{ background: '#fff', border: '2px solid #11796f', borderRadius: 16, padding: 16, display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0 }}>{editingLineId ? 'আইটেম এডিট করুন' : 'নতুন আইটেম এন্ট্রি'}</h3>
            <label style={{ fontWeight: 700 }}>প্রোডাক্টের নাম
              <input value={draftLine.name} onChange={e => { updateDraft('name', e.target.value); updateDraft('itemId', '') }} placeholder="তালিকা থেকে নির্বাচন করুন বা নাম লিখুন" style={{ width: '100%', boxSizing: 'border-box', padding: 12, marginTop: 6, borderRadius: 10 }} />
            </label>
            <div className="resident-form-grid">
              <label>পরিমাণ
                <input type="number" min="0.001" step="any" value={draftLine.quantity} onChange={e => updateDraft('quantity', e.target.value)} placeholder="যেমন ২০০ বা ০.৫" style={{ width: '100%', boxSizing: 'border-box', padding: 12, marginTop: 6, borderRadius: 10 }} />
              </label>
              <label>একক
                <select value={draftLine.unit} onChange={e => updateDraft('unit', e.target.value)} style={{ width: '100%', padding: 12, marginTop: 6, borderRadius: 10 }}>
                  {UNITS.map(unit => <option key={unit}>{unit}</option>)}
                </select>
              </label>
              <label>মোট টাকা (৳)
                <input type="number" min="0" step="any" value={draftLine.price} onChange={e => updateDraft('price', e.target.value)} placeholder="আইটেমটির মোট দাম" style={{ width: '100%', boxSizing: 'border-box', padding: 12, marginTop: 6, borderRadius: 10 }} />
              </label>
              <label>ক্যাটাগরি
                <select value={draftLine.category} onChange={e => updateDraft('category', e.target.value)} style={{ width: '100%', padding: 12, marginTop: 6, borderRadius: 10 }}>
                  {CATEGORIES.map(category => <option key={category}>{category}</option>)}
                </select>
              </label>
            </div>
            <label>আইটেমের নোট (ঐচ্ছিক)
              <input value={draftLine.note} onChange={e => updateDraft('note', e.target.value)} placeholder="যেমন: ভালো মানের" style={{ width: '100%', boxSizing: 'border-box', padding: 12, marginTop: 6, borderRadius: 10 }} />
            </label>
            {draftLine.price !== '' && <button type="button" className="primary-button" onClick={saveDraftLine} disabled={!draftLine.name.trim() || !(Number(draftLine.quantity) > 0) || !(Number(draftLine.price) >= 0)}>
              {editingLineId ? 'এডিট সেভ করুন' : '＋ আইটেম সেভ করুন'}
            </button>}
            {editingLineId && <button type="button" className="text-button" onClick={cancelLineEdit}>এডিট বাতিল</button>}
          </div>

          <div className="resident-panel" style={{ marginTop: 14 }}>
            <h3>খরচের সামারি · {lines.length}টি আইটেম</h3>
            {lines.length === 0 && <p>এখনো কোনো আইটেম সেভ করা হয়নি। উপরে নাম, পরিমাণ ও টাকা দিয়ে “আইটেম সেভ করুন” চাপুন।</p>}
            <div style={{ display: 'grid', gap: 8 }}>
              {lines.map((line, index) => (
                <div key={line.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: '1px solid #dbe3ec', borderRadius: 12, padding: 12, background: '#fff' }}>
                  <div style={{ flex: '1 1 180px' }}>
                    <strong>{index + 1}. {line.name}</strong>
                    <div style={{ color: '#64748b', fontSize: 13 }}>{line.quantity} {line.unit}{line.note ? ` · ${line.note}` : ''}</div>
                  </div>
                  <strong style={{ color: '#11796f' }}>{money(line.price)}</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="text-button" onClick={() => editSavedLine(line)}>এডিট</button>
                    <button type="button" className="delete-button" onClick={() => deleteSavedLine(line.id)}>মুছুন</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="resident-actions" style={{ marginTop: 10, flexWrap: 'wrap' }}>
            <button type="button" className="text-button" onClick={() => setLines(current => [...current, newLine()])}>＋ আরও আইটেম যোগ করুন</button>
            <button type="button" className="text-button" onClick={() => {
              const previous = [...markets].sort((a,b) => (b.date || '').localeCompare(a.date || ''))[0]
              if (!previous?.items?.length) { window.alert('কপি করার মতো আগের আইটেম পাওয়া যায়নি।'); return }
              setLines(previous.items.map(i => ({ ...i, id: makeId(), quantity: i.quantity ?? '', price: i.price ?? '', note: i.note || '' }))); setDraftLine(newLine()); setEditingLineId(null)
              window.alert('আগের বাজারের আইটেম কপি হয়েছে। প্রতিটি আইটেমের মোট টাকা লিখুন।')
            }}>আগের বাজারের আইটেম কপি</button>
            <label>এন্ট্রির অবস্থা<select value={entryStatus} onChange={e => setEntryStatus(e.target.value)}><option value="complete">সম্পূর্ণ</option><option value="draft">Draft / পরে সম্পূর্ণ করব</option></select></label>
          </div>
          <div className="resident-stat-card" style={{ marginTop: 12 }}>
            <strong>বাজারের মোট: {money(total)}</strong>
            <p>প্রতিটি আইটেমের মোট টাকা নিজে লিখবেন। পরিমাণ ও একক শুধু কেনাকাটার বিবরণ। ২০০ গ্রাম বা ০.২ কেজি, ১টা বা ২টা যেকোনো পরিমাণ দেওয়া যাবে। মুঠার নির্দিষ্ট ওজন ধরা হবে না।</p>
          </div>
          <div className="resident-panel" style={{ marginTop: 14 }}>
            <h3>খরচের সামারি</h3>
            <div className="resident-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span>মোট আইটেম: {lines.length}</span><span>পণ্যের খরচ: {money(productTotal)}</span><span>গ্যাস / যাতায়াত / অন্যান্য: {money(extraTotal)}</span></div>
            <h2 style={{ textAlign: 'right' }}>সর্বমোট: {money(total)}</h2>
            <h3>কে কত টাকা দিয়েছে? (ঐচ্ছিক)</h3>
            {buyerNames.map(name => {
              const row = paymentRows.find(p => p.name === name) || { name, amount: '' }
              return <div key={name} className="resident-actions"><span>{name}</span><input type="number" min="0" step="any" value={row.amount} placeholder="টাকা দিয়েছে" onChange={e => setPaymentRows(current => current.some(p => p.name === name) ? current.map(p => p.name === name ? { ...p, amount: e.target.value } : p) : [...current, { name, amount: e.target.value }])} /></div>
            })}
            <div className="resident-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span>মোট জমা/দেওয়া: {money(paidTotal)}</span><span>বাকি / অতিরিক্ত: {money(remainingPayment)}</span></div>
          </div>
          <label style={{ display: 'block', marginTop: 12 }}>সামগ্রিক নোট<textarea value={note} onChange={e => setNote(e.target.value)} rows="2" placeholder="বাজার সম্পর্কে নোট" /></label>
          <label style={{ display: 'block', marginTop: 12 }}>রসিদ / বাজারের স্লিপ (একাধিক ছবি বা PDF)<input type="file" accept="image/*,application/pdf" multiple onChange={e => setFiles(Array.from(e.target.files || []))} /></label>
          {files.length > 0 && <p>{files.length}টি নতুন ফাইল নির্বাচিত</p>}
          <div className="resident-actions" style={{ marginTop: 14 }}><button type="submit" className="primary-button" disabled={saving}>{saving ? 'সংরক্ষণ হচ্ছে…' : editingId ? 'পরিবর্তন সংরক্ষণ' : 'বাজার সংরক্ষণ'}</button>{editingId && <button type="button" className="text-button" onClick={resetForm}>এডিট বাতিল</button>}</div>
        </form>
      </div>

      {showCatalog && <div className="resident-panel">
        <h2>আইটেম ও বাজারকারী তালিকা</h2>
        <h3>নতুন আইটেম তালিকায় যোগ করুন</h3>
        <div className="resident-form-grid">
          <label>নাম<input value={catalogName} onChange={e => setCatalogName(e.target.value)} /></label>
          <label>ক্যাটাগরি<select value={catalogCategory} onChange={e => setCatalogCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>একক<select value={catalogUnit} onChange={e => setCatalogUnit(e.target.value)}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
          <button type="button" className="text-button" onClick={addCatalog} disabled={!catalogName.trim()}>তালিকায় যোগ</button>
        </div>
        <h3 style={{ marginTop: 16 }}>আইটেম তালিকা ({items.length})</h3>
        <div className="history-table"><table><thead><tr><th>আইটেম</th><th>ক্যাটাগরি</th><th>একক</th><th>কাজ</th></tr></thead><tbody>
          {items.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.category}</td><td>{item.unit}</td><td><button type="button" className="text-button" onClick={() => renameItem(item)}>নাম বদল</button> <button type="button" className="delete-button" onClick={() => deleteItem(item)}>মুছুন</button></td></tr>)}
        </tbody></table></div>
        <h3 style={{ marginTop: 16 }}>Resident List থেকে পাওয়া নাম ({residentNames.length})</h3>
        <p>Resident List-এ নতুন সদস্য যোগ বা নাম পরিবর্তন করলে পেজটি আবার খুললে এখানে আপডেট হবে।</p>
        <div className="resident-actions" style={{ flexWrap: 'wrap' }}>{residentNames.map(name => <span key={name}>{name}</span>)}</div>
        <h3 style={{ marginTop: 16 }}>ম্যানুয়ালি যোগ করা বাজারকারী ({managers.length})</h3>
        {managers.map(name => <div key={name} className="resident-actions"><span>{name}</span><button type="button" className="text-button" onClick={() => renameManager(name)}>নাম বদল</button><button type="button" className="delete-button" onClick={() => deleteManager(name)}>মুছুন</button></div>)}
      </div>}

      <div className="resident-panel">
        <h2>বাজারের হিসাব ও সার্চ</h2>
        <div className="resident-form-grid">
          <label>তারিখ<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label>সার্চ<input value={search} onChange={e => setSearch(e.target.value)} placeholder="আইটেম, বাজারকারী, দোকান, নোট…" /></label>
        </div>
        <label style={{ display: 'block', marginTop: 10 }}><input type="checkbox" checked={showAllDates} onChange={e => setShowAllDates(e.target.checked)} /> সব তারিখের হিসাব দেখুন</label>
        <p>{filteredMarkets.length}টি বাজার · মোট {money(filteredMarkets.reduce((s,m) => s + Number(m.amount || 0), 0))}</p>
        <div className="history-table" style={{ overflowX: 'auto' }}><table>
          <thead><tr><th>তারিখ</th><th>বাজার</th><th>বাজারকারী</th><th>দোকান</th><th>আইটেম / খরচ</th><th>মোট</th><th>রসিদ</th><th>কাজ</th></tr></thead>
          <tbody>
            {filteredMarkets.map(market => {
              const linked = receipts.filter(r => r.marketId === market.id)
              return <tr key={market.id}><td>{market.date}</td><td>{market.title}{market.status === 'draft' ? ' · Draft' : ''}</td><td>{(market.buyers || (market.buyer ? [market.buyer] : [])).join(', ') || '—'}</td><td>{market.shop || '—'}</td><td>{market.items?.length ? market.items.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(', ') : 'পুরোনো হিসাব'}</td><td>{money(market.amount)}{market.editHistory?.length ? <div><small>সংশোধন: {market.editHistory.length} বার</small></div> : null}</td><td>{linked.map(r => <button key={r.id} type="button" className="text-button" onClick={() => openReceipt(r)}>{r.name || 'রসিদ খুলুন'}</button>)}</td><td><button type="button" className="text-button" onClick={() => startEdit(market)}>এডিট</button> <button type="button" className="delete-button" onClick={() => removeMarket(market)}>ডিলিট</button></td></tr>
            })}
            {filteredMarkets.length === 0 && <tr><td colSpan="8">কোনো বাজারের হিসাব পাওয়া যায়নি।</td></tr>}
          </tbody>
        </table></div>
      </div>
    </div>
  )
}
