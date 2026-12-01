import { accDate } from './accounting.js'
import { getMonthResponsibility, withCopiedMonth } from './responsibility.js'
import { todayDhaka } from './dhaka.js'

// Monthly collection, one table row per batch. Stored inside the main data object:
//   data.collections['YYYY-MM'] = {
//     perHead: 2150,
//     batches: { [batchId]: {
//       students: 50,                                   // total students of the batch that month
//       payments: [{id, date, count, amount}],          // each time some students paid
//       collector: {id, name},
//       handovers: [{id, date, amount, to: {id, name}}] // collector -> manager
//     } },
//   }
// Besides the batches, a month has "other" payers (students outside the batches, staff, teachers, ...):
//   data.collections[month].others = [{ id, name, amount }]   // only the money they paid, no expected amount
// Until the first change a month shows the three default rows below.
// Every payment is also written to the deposits list (nargis-mess-deposits-v1)
// by syncPaymentToDeposits, so the dashboard and reports keep reading one place.
// (Older data may hold `students: [...]` directly on the month: it is ignored now.)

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

export const readExpenses = () => readList(EXPENSE_KEY)
export const readMarkets = () => readList(MARKET_KEY)

const num = (value) => Number(value) || 0

export const DEFAULT_OTHERS = [
  { id: 'o-student', name: 'ছাত্র', amount: 0 },
  { id: 'o-staff', name: 'স্টাফ', amount: 0 },
  { id: 'o-teacher', name: 'শিক্ষক', amount: 0 },
]

// A month without its own list starts with the row names of the latest earlier month (amounts back to 0).
export function getOthers(data, month) {
  const all = data.collections || {}
  const own = all[month]?.others
  if (Array.isArray(own)) return own
  const earlier = Object.keys(all)
    .filter((key) => key < month && Array.isArray(all[key]?.others))
    .sort()
  if (earlier.length) return all[earlier[earlier.length - 1]].others.map((o) => ({ ...o, amount: 0 }))
  return DEFAULT_OTHERS
}
const othersTotal = (data, month) => getOthers(data, month).reduce((sum, o) => sum + num(o.amount), 0)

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

const hasStudents = (entry) => entry.students !== undefined && entry.students !== null && entry.students !== ''

// Students of a batch: this month's number, else the latest earlier month's, else 0.
export function getStudents(data, month, batchId) {
  const own = batchEntry(data, month, batchId)
  if (hasStudents(own)) return num(own.students)
  const earlier = Object.keys(data.collections || {})
    .filter((key) => key < month && hasStudents(batchEntry(data, key, batchId)))
    .sort()
  if (earlier.length) return num(batchEntry(data, earlier[earlier.length - 1], batchId).students)
  return 0
}

function hasAnyEntry(data, month, batchId) {
  const entry = batchEntry(data, month, batchId)
  return hasStudents(entry) || (Array.isArray(entry.payments) && entry.payments.length > 0)
}

function previousMonthOf(month) {
  const [year, mon] = month.split('-').map(Number)
  const date = new Date(year, mon - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function batchNumbers(data, month, batchId, perHead) {
  const entry = batchEntry(data, month, batchId)
  const payments = Array.isArray(entry.payments) ? entry.payments : []
  const handovers = Array.isArray(entry.handovers) ? entry.handovers : []
  const students = getStudents(data, month, batchId)
  const paidCount = payments.reduce((sum, p) => sum + num(p.count), 0)
  const collected = payments.reduce((sum, p) => sum + num(p.amount), 0)
  const handed = handovers.reduce((sum, h) => sum + num(h.amount), 0)
  const expected = students * perHead
  return {
    entry,
    students,
    payments,
    handovers,
    paidCount,
    collected,
    handed,
    expected,
    dueCount: Math.max(students - paidCount, 0),
    dueAmount: Math.max(expected - collected, 0),
    extra: Math.max(collected - expected, 0),
    withCollector: collected - handed,
  }
}

// A batch shows in a month unless it is marked ended; an ended batch still shows in
// months where it has data, so old months keep their numbers.
export function visibleBatches(data, month) {
  return (data.batches || []).filter((batch) => !batch.ended || hasAnyEntry(data, month, batch.id))
}

export function computeCollection(data, month) {
  const perHead = getPerHead(data, month)
  const prevMonth = previousMonthOf(month)
  const prevPerHead = getPerHead(data, prevMonth)

  const rows = visibleBatches(data, month).map((batch) => {
    const now = batchNumbers(data, month, batch.id, perHead)
    // Last month's unpaid amount is shown for information only (not added to this month).
    const prev = hasAnyEntry(data, prevMonth, batch.id)
      ? batchNumbers(data, prevMonth, batch.id, prevPerHead)
      : null
    return {
      batch,
      ...now,
      collector: now.entry.collector || null,
      prevDue: prev ? prev.dueAmount : 0,
    }
  })

  const sum = (key) => rows.reduce((total, row) => total + row[key], 0)
  const others = getOthers(data, month)
  const othersMoney = others.reduce((total, o) => total + num(o.amount), 0)
  return {
    perHead,
    rows,
    others,
    totals: {
      others: othersMoney,
      students: sum('students'),
      expected: sum('expected'),
      paidCount: sum('paidCount'),
      collected: sum('collected') + othersMoney, // every taka received: batches + others
      batchCollected: sum('collected'),
      dueCount: sum('dueCount'),
      dueAmount: sum('dueAmount'),
      prevDue: sum('prevDue'),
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

function withBatch(data, month, batchId, change) {
  return withMonth(data, month, (entry) => {
    const batches = { ...(entry.batches || {}) }
    batches[batchId] = change(batches[batchId] || {})
    return { ...entry, batches }
  })
}

export function withPerHead(data, month, amount) {
  return withMonth(data, month, (entry) => ({ ...entry, perHead: Number(amount) }))
}

export function withStudents(data, month, batchId, count) {
  return withBatch(data, month, batchId, (b) => ({ ...b, students: Number(count) }))
}

export function withPayment(data, month, batchId, payment) {
  return withBatch(data, month, batchId, (b) => ({ ...b, payments: [...(b.payments || []), payment] }))
}

export function withoutPayment(data, month, batchId, paymentId) {
  return withBatch(data, month, batchId, (b) => ({
    ...b,
    payments: (b.payments || []).filter((p) => p.id !== paymentId),
  }))
}

export function withCollector(data, month, batchId, person) {
  return withBatch(data, month, batchId, (b) => ({ ...b, collector: person }))
}

export function withHandover(data, month, batchId, handover) {
  return withBatch(data, month, batchId, (b) => ({ ...b, handovers: [...(b.handovers || []), handover] }))
}

export function withoutHandover(data, month, batchId, handoverId) {
  return withBatch(data, month, batchId, (b) => ({
    ...b,
    handovers: (b.handovers || []).filter((h) => h.id !== handoverId),
  }))
}

// Keeps the deposits list in step with the payments typed on the Collection page.
export function syncPaymentToDeposits(batch, payment) {
  const list = readList(DEPOSIT_KEY).filter((d) => d.collectionPaymentId !== payment.id)
  list.push({
    id: `coll-${payment.id}`,
    source: 'collection',
    collectionPaymentId: payment.id,
    name: batch.name,
    group: '',
    batch: batch.name,
    residentId: null,
    amount: num(payment.amount),
    date: payment.date,
    note: `Collection · ${num(payment.count)}`,
  })
  localStorage.setItem(DEPOSIT_KEY, JSON.stringify(list))
}

export function removePaymentFromDeposits(paymentId) {
  const list = readList(DEPOSIT_KEY)
  const next = list.filter((d) => d.collectionPaymentId !== paymentId)
  if (next.length !== list.length) localStorage.setItem(DEPOSIT_KEY, JSON.stringify(next))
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
  const amount = (item) => num(item.amount)

  const byPerson = new Map()
  handoversOf(month).forEach((h) => {
    const key = h.to?.id ?? 'none'
    const row = byPerson.get(key) || { id: key, name: h.to?.name || '-', amount: 0 }
    row.amount += amount(h)
    byPerson.set(key, row)
  })

  // A month with handovers recorded counts those (old way); otherwise the money collected is
  // taken as being with the managers (simple collection page, no handover step).
  const collectedOf = (key) =>
    Object.values(all[key]?.batches || {}).reduce(
      (sum, b) => sum + (Array.isArray(b.payments) ? b.payments.reduce((x, p) => x + num(p.amount), 0) : 0),
      0
    ) + othersTotal(data, key)
  const receivedOf = (key) => {
    const handed = handoversOf(key).reduce((sum, h) => sum + amount(h), 0)
    return handoversOf(key).length > 0 ? handed : collectedOf(key)
  }
  const handedThisMonth = [...byPerson.values()].reduce((total, row) => total + row.amount, 0)
  const monthReceived = handoversOf(month).length > 0 ? handedThisMonth : collectedOf(month)
  const spendIn = (inMonth) =>
    [...expenses, ...markets]
      .filter((item) => inMonth(String(accDate(item) || '').slice(0, 7)))
      .reduce((total, item) => total + amount(item), 0)
  const monthSpent = spendIn((key) => key === month)

  const receivedToDate = Object.keys(all)
    .filter((key) => key <= month)
    .reduce((total, key) => total + receivedOf(key), 0)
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

// "Prepare this month": fills what this month is still missing from the latest earlier
// month: per-person amount, students of each running batch, each batch's collector and
// the duty team. Anything already set for this month is kept. Payments and handovers
// are never copied. Returns the new data and what was filled.
export function prepareMonth(data, month) {
  const from = previousMonthOf(month)
  const filled = { perHead: false, students: 0, collectors: 0, team: false }
  let next = data

  if (!(Number((data.collections || {})[month]?.perHead) > 0)) {
    next = withPerHead(next, month, getPerHead(data, month))
    filled.perHead = true
  }

  ;(data.batches || [])
    .filter((batch) => !batch.ended)
    .forEach((batch) => {
      const own = batchEntry(next, month, batch.id)
      if (!hasStudents(own)) {
        const count = getStudents(data, month, batch.id)
        if (count > 0) {
          next = withStudents(next, month, batch.id, count)
          filled.students += 1
        }
      }
      const before = batchEntry(data, from, batch.id).collector
      if (!own.collector && before) {
        next = withCollector(next, month, batch.id, before)
        filled.collectors += 1
      }
    })

  if (
    getMonthResponsibility(next, month).all.length === 0 &&
    getMonthResponsibility(data, from).all.length > 0
  ) {
    next = withCopiedMonth(next, from, month)
    filled.team = true
  }

  const changed = filled.perHead || filled.students > 0 || filled.collectors > 0 || filled.team
  return { data: next, filled, changed }
}

// How many collector / handover records of this month carry this person (used to warn before a rename).
export function countPersonRecords(data, month, personId) {
  const batches = Object.values(((data.collections || {})[month] || {}).batches || {})
  return batches.reduce((total, b) => {
    const asCollector = b.collector && b.collector.id === personId ? 1 : 0
    const asReceiver = (Array.isArray(b.handovers) ? b.handovers : []).filter((h) => h.to?.id === personId).length
    return total + asCollector + asReceiver
  }, 0)
}

// Puts the new name on this month's collector / handover records of that person (a spelling fix).
export function withPersonNameInCollections(data, month, personId, name) {
  const all = data.collections || {}
  const entry = all[month]
  if (!entry || !entry.batches) return data
  const batches = {}
  Object.entries(entry.batches).forEach(([id, b]) => {
    batches[id] = {
      ...b,
      ...(b.collector && b.collector.id === personId ? { collector: { ...b.collector, name } } : {}),
      ...(Array.isArray(b.handovers)
        ? { handovers: b.handovers.map((h) => (h.to?.id === personId ? { ...h, to: { ...h.to, name } } : h)) }
        : {}),
    }
  })
  return { ...data, collections: { ...all, [month]: { ...entry, batches } } }
}

// ───── Deadline and colours (one deadline per month, same for every batch) ─────
export function getDeadline(data, month) {
  const entry = (data.collections || {})[month]
  return entry && typeof entry.deadline === 'string' ? entry.deadline : ''
}

export function withDeadline(data, month, date) {
  return withMonth(data, month, (entry) => ({ ...entry, deadline: date || '' }))
}

// Today as YYYY-MM-DD in Bangladesh time (kept outside components on purpose).
export function todayKey() {
  return todayDhaka()
}

// paid = everything collected · partial = some money, not all · overdue = deadline passed with money still due
// waiting = nothing yet but the deadline has not passed (or there is none) · none = no students / no amount
export function batchStatus(row, deadline, today) {
  if (!row.expected || row.expected <= 0) return 'none'
  if (row.collected >= row.expected) return 'paid'
  const late = !!deadline && today > deadline
  if (late) return 'overdue'
  return row.collected > 0 ? 'partial' : 'waiting'
}

// 0..100 for the little progress bar
export function paidPercent(row) {
  if (!row.expected || row.expected <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((row.collected / row.expected) * 100)))
}

// ───────── simple collection page: set a batch's total directly, and the "other" rows ─────────
const dateInMonth = (month) => (todayKey().slice(0, 7) === month ? todayKey() : `${month}-01`)

// Sets how much a batch paid in total. The payment list becomes one line (the number of
// people who paid is kept), and the deposits list follows.
export function withBatchTotal(data, month, row, amount, makeId) {
  const old = Array.isArray(row.payments) ? row.payments : []
  old.forEach((p) => removePaymentFromDeposits(p.id))
  const value = Number(amount)
  if (!(value > 0)) return withBatch(data, month, row.batch.id, (b) => ({ ...b, payments: [] }))
  const payment = { id: makeId(), date: dateInMonth(month), count: row.paidCount || 0, amount: value }
  syncPaymentToDeposits(row.batch, payment)
  return withBatch(data, month, row.batch.id, (b) => ({ ...b, payments: [payment] }))
}

const otherDepositId = (month, id) => `other-${month}-${id}`

function syncOther(month, other) {
  const depositId = otherDepositId(month, other.id)
  removePaymentFromDeposits(depositId)
  if (num(other.amount) > 0) {
    syncPaymentToDeposits({ name: other.name }, { id: depositId, date: dateInMonth(month), count: 0, amount: other.amount })
  }
}

function withOthers(data, month, change) {
  return withMonth(data, month, (entry) => ({ ...entry, others: change(Array.isArray(entry.others) ? entry.others : getOthers(data, month)) }))
}

export function withOtherAmount(data, month, id, amount) {
  const value = Math.max(Number(amount) || 0, 0)
  const next = withOthers(data, month, (list) => list.map((o) => (o.id === id ? { ...o, amount: value } : o)))
  const changed = getOthers(next, month).find((o) => o.id === id)
  if (changed) syncOther(month, changed)
  return next
}

export function withOtherRenamed(data, month, id, name) {
  const next = withOthers(data, month, (list) => list.map((o) => (o.id === id ? { ...o, name } : o)))
  const changed = getOthers(next, month).find((o) => o.id === id)
  if (changed) syncOther(month, changed)
  return next
}

export function withOtherAdded(data, month, name, id) {
  return withOthers(data, month, (list) => [...list, { id, name, amount: 0 }])
}

export function withOtherRemoved(data, month, id) {
  removePaymentFromDeposits(otherDepositId(month, id))
  return withOthers(data, month, (list) => list.filter((o) => o.id !== id))
}
