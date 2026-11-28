import { getMonthResponsibility } from './responsibility.js'

// Monthly collection. Stored inside the main data object:
//   data.collections['YYYY-MM'] = {
//     perHead: 2150,
//     batches: { [batchId]: { collector: {id, name}, handovers: [{id, date, amount, to: {id, name}}] } },
//   }
//     students: [{id, name, room, batchId}]   // optional: member list saved for that month
// Who paid is NOT stored here: it is worked out from the deposits of that month.
// `students` is refreshed automatically while the month is the current one and
// stays frozen after that, so old months do not change when members come and go.

export const DEFAULT_PER_HEAD = 2150
const DEPOSIT_KEY = 'nargis-mess-deposits-v1'
const EXPENSE_KEY = 'nargis-mess-expenses-v1'
const MARKET_KEY = 'nargis-mess-market-v1'

function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export const readDeposits = () => readList(DEPOSIT_KEY)
export const readExpenses = () => readList(EXPENSE_KEY)
export const readMarkets = () => readList(MARKET_KEY)

// Members of the current mess, in the shape saved for a month.
export function currentStudents(data) {
  const batches = data.batches || []
  return (data.residents || [])
    .filter((r) => r.status !== 'Inactive')
    .map((r) => ({
      id: r.id,
      name: r.name,
      room: r.room,
      batchId: batches.find((b) => b.name === r.room)?.id ?? null,
    }))
}

export function hasSavedStudents(data, month) {
  return Array.isArray((data.collections || {})[month]?.students)
}

function sameStudents(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

// True when the month's saved list is missing or out of date AND may be refreshed
// (only the current month refreshes by itself; older months need a manual save).
export function needsStudentSnapshot(data, month, currentMonth) {
  if (month !== currentMonth) return false
  const saved = (data.collections || {})[month]?.students
  return !Array.isArray(saved) || !sameStudents(saved, currentStudents(data))
}

export function withStudentSnapshot(data, month) {
  return withMonth(data, month, (entry) => ({ ...entry, students: currentStudents(data) }))
}

// A month without its own amount starts from the latest earlier month that has one.
export function getPerHead(data, month) {
  const all = data.collections || {}
  if (Number(all[month]?.perHead) > 0) return Number(all[month].perHead)
  const earlier = Object.keys(all)
    .filter((key) => key < month && Number(all[key]?.perHead) > 0)
    .sort()
  if (earlier.length) return Number(all[earlier[earlier.length - 1]].perHead)
  return DEFAULT_PER_HEAD
}

function batchEntry(data, month, batchId) {
  return (data.collections || {})[month]?.batches?.[batchId] || {}
}

export function computeCollection(data, deposits, month) {
  const perHead = getPerHead(data, month)
  const saved = (data.collections || {})[month]?.students
  const usingSaved = Array.isArray(saved)
  const residents = usingSaved ? saved : (data.residents || []).filter((r) => r.status !== 'Inactive')
  const paidBy = {}
  deposits.forEach((d) => {
    if (String(d.date || '').slice(0, 7) !== month) return
    paidBy[d.residentId] = (paidBy[d.residentId] || 0) + (Number(d.amount) || 0)
  })

  const rows = (data.batches || []).map((batch) => {
    const students = residents
      .filter((r) => (usingSaved && r.batchId != null ? r.batchId === batch.id : r.room === batch.name))
      .map((r) => {
        const paid = paidBy[r.id] || 0
        const rest = Math.max(perHead - paid, 0)
        return { id: r.id, name: r.name, paid, rest, full: rest === 0 }
      })
    const entry = batchEntry(data, month, batch.id)
    const handovers = Array.isArray(entry.handovers) ? entry.handovers : []
    const collected = students.reduce((sum, s) => sum + s.paid, 0)
    const handed = handovers.reduce((sum, h) => sum + (Number(h.amount) || 0), 0)
    return {
      batch,
      students,
      count: students.length,
      paidFull: students.filter((s) => s.full).length,
      dueStudents: students.filter((s) => !s.full),
      expected: students.length * perHead,
      collected,
      dueAmount: students.reduce((sum, s) => sum + s.rest, 0),
      collector: entry.collector || null,
      handovers,
      handed,
      withCollector: collected - handed,
    }
  })

  const sum = (key) => rows.reduce((total, row) => total + row[key], 0)
  return {
    perHead,
    usingSaved,
    rows,
    totals: {
      expected: sum('expected'),
      collected: sum('collected'),
      dueAmount: sum('dueAmount'),
      handed: sum('handed'),
      withCollector: sum('withCollector'),
    },
  }
}

function withMonth(data, month, change) {
  const all = data.collections || {}
  const entry = all[month] || {}
  return { ...data, collections: { ...all, [month]: change(entry) } }
}

export function withPerHead(data, month, amount) {
  return withMonth(data, month, (entry) => ({ ...entry, perHead: Number(amount) }))
}

export function withCollector(data, month, batchId, person) {
  return withMonth(data, month, (entry) => {
    const batches = { ...(entry.batches || {}) }
    batches[batchId] = { ...(batches[batchId] || {}), collector: person }
    return { ...entry, batches }
  })
}

export function withHandover(data, month, batchId, handover) {
  return withMonth(data, month, (entry) => {
    const batches = { ...(entry.batches || {}) }
    const current = batches[batchId] || {}
    batches[batchId] = { ...current, handovers: [...(current.handovers || []), handover] }
    return { ...entry, batches }
  })
}

export function withoutHandover(data, month, batchId, handoverId) {
  return withMonth(data, month, (entry) => {
    const batches = { ...(entry.batches || {}) }
    const current = batches[batchId] || {}
    batches[batchId] = {
      ...current,
      handovers: (current.handovers || []).filter((h) => h.id !== handoverId),
    }
    return { ...entry, batches }
  })
}

// People who can collect or receive: the month's managers/assistants first, then everyone else.
export function personOptions(data, month) {
  const responsible = getMonthResponsibility(data, month)
  const ids = new Set(responsible.all.map((p) => p.id))
  const rest = (data.residents || [])
    .filter((r) => r.status !== 'Inactive' && !ids.has(r.id))
    .map((r) => ({ id: r.id, name: r.name }))
  return { managers: responsible.managers, responsible: responsible.all, rest }
}

// Cash in the managers' hands: money handed over to them minus all spending
// (market + general expenses). Spending has no person on it, so the two
// managers are counted together. Returns this month's figures and the running
// total up to the end of that month.
export function computeManagerCash(data, month, expenses, markets) {
  const all = data.collections || {}
  const handoversOf = (key) =>
    Object.values(all[key]?.batches || {}).flatMap((b) => (Array.isArray(b.handovers) ? b.handovers : []))
  const amount = (item) => Number(item.amount) || 0

  const byPerson = new Map()
  handoversOf(month).forEach((h) => {
    const key = h.to?.id ?? 'none'
    const row = byPerson.get(key) || { id: key, name: h.to?.name || '-', amount: 0 }
    row.amount += amount(h)
    byPerson.set(key, row)
  })

  const monthReceived = [...byPerson.values()].reduce((total, row) => total + row.amount, 0)
  const spendIn = (inMonth) =>
    [...expenses, ...markets]
      .filter((item) => inMonth(String(item.date || '').slice(0, 7)))
      .reduce((total, item) => total + amount(item), 0)
  const monthSpent = spendIn((key) => key === month)

  const receivedToDate = Object.keys(all)
    .filter((key) => key <= month)
    .reduce((total, key) => total + handoversOf(key).reduce((sum, h) => sum + amount(h), 0), 0)
  const spentToDate = spendIn((key) => key !== '' && key <= month)

  return {
    perPerson: [...byPerson.values()],
    monthReceived,
    monthSpent,
    monthNet: monthReceived - monthSpent,
    receivedToDate,
    spentToDate,
    inHand: receivedToDate - spentToDate,
  }
}
