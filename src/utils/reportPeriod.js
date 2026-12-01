import { todayDhaka } from './dhaka.js'
// Report periods (a month, one day, or custom dates) and the tables built from them.

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return ymd(d)
}
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000)

export const todayKey = () => todayDhaka()

export function getPeriod({ mode, month, day, from, to }) {
  if (mode === 'day') {
    const d = day || todayKey()
    const p = addDays(d, -1)
    return { start: d, end: d, label: d, fileLabel: d, prevStart: p, prevEnd: p, prevLabel: p }
  }
  if (mode === 'custom') {
    let s = from || todayKey()
    let e = to || s
    if (e < s) [s, e] = [e, s]
    const length = daysBetween(s, e) + 1
    const pe = addDays(s, -1)
    const ps = addDays(s, -length)
    return {
      start: s,
      end: e,
      label: `${s} → ${e}`,
      fileLabel: `${s}_to_${e}`,
      prevStart: ps,
      prevEnd: pe,
      prevLabel: `${ps} → ${pe}`,
    }
  }
  const m = month || todayKey().slice(0, 7)
  const [y, mo] = m.split('-').map(Number)
  const prev = new Date(y, mo - 2, 1)
  const pm = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`
  return {
    start: `${m}-01`,
    end: ymd(new Date(y, mo, 0)),
    label: m,
    fileLabel: m,
    prevStart: `${pm}-01`,
    prevEnd: ymd(new Date(prev.getFullYear(), prev.getMonth() + 1, 0)),
    prevLabel: pm,
  }
}

export function inRange(date, start, end) {
  const d = String(date || '').slice(0, 10)
  return d >= start && d <= end
}

function marketLines(market) {
  if (Array.isArray(market.items) && market.items.length) {
    return market.items.map((item) => ({
      name: String(item.name || '').trim(),
      unit: item.unit || '',
      qty: Number(item.quantity) || 0,
      amount: Number(item.lineTotal ?? item.price) || 0,
    }))
  }
  // old records that only have a total amount
  return [{ name: market.title || '', unit: '', qty: 1, amount: Number(market.amount) || 0 }]
}

function addUp(markets) {
  const map = new Map()
  markets.forEach((market) => {
    marketLines(market).forEach((line) => {
      const key = `${line.name.toLowerCase()}|${line.unit}`
      const row = map.get(key) || { name: line.name, unit: line.unit, qty: 0, amount: 0 }
      row.qty += line.qty
      row.amount += line.amount
      map.set(key, row)
    })
  })
  return map
}

// Item by item, this period against the previous one (same name AND same unit only).
export function buildItemRows(markets, prevMarkets) {
  const now = addUp(markets)
  const before = addUp(prevMarkets)
  const prevNames = new Set([...before.values()].map((r) => r.name.toLowerCase()))
  const nowNames = new Set([...now.values()].map((r) => r.name.toLowerCase()))

  const rows = [...now.entries()]
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([key, row]) => {
      const prev = before.get(key)
      let status = 'same'
      if (!prev) status = prevNames.has(row.name.toLowerCase()) ? 'unit' : 'new'
      else if (row.qty > prev.qty) status = 'up'
      else if (row.qty < prev.qty) status = 'down'
      return {
        ...row,
        unitPrice: row.qty > 0 ? row.amount / row.qty : 0,
        prevQty: prev ? prev.qty : null,
        prevAmount: prev ? prev.amount : null,
        diffQty: prev ? row.qty - prev.qty : null,
        diffPct: prev && prev.qty > 0 ? ((row.qty - prev.qty) / prev.qty) * 100 : null,
        status,
      }
    })

  before.forEach((row, key) => {
    if (now.has(key) || nowNames.has(row.name.toLowerCase())) return
    rows.push({
      ...row,
      qty: 0,
      amount: 0,
      unitPrice: 0,
      prevQty: row.qty,
      prevAmount: row.amount,
      diffQty: -row.qty,
      diffPct: -100,
      status: 'gone',
    })
  })
  return rows
}

// One row per date, newest first: deposits, spending (general expenses + market) and details.
export function buildDayRows(deposits, expenses, markets, buyerText) {
  const days = new Map()
  const day = (date) => {
    const key = String(date || '').slice(0, 10)
    if (!days.has(key)) days.set(key, { date: key, deposit: 0, spend: 0, details: [] })
    return days.get(key)
  }
  deposits.forEach((d) => {
    day(d.date).deposit += Number(d.amount) || 0
  })
  expenses.forEach((e) => {
    const row = day(e.date)
    row.spend += Number(e.amount) || 0
    row.details.push({ kind: 'expense', title: e.title || '', category: e.category || '', amount: Number(e.amount) || 0 })
  })
  markets.forEach((m) => {
    const row = day(m.date)
    row.spend += Number(m.amount) || 0
    marketLines(m).forEach((line) => {
      row.details.push({
        kind: 'market',
        title: line.name,
        qty: line.qty,
        unit: line.unit,
        amount: line.amount,
        buyer: buyerText(m),
      })
    })
  })
  return [...days.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}
