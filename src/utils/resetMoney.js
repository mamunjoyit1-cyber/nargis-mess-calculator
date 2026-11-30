// "Start fresh": removes only the money entries (payments, handovers, expenses, market purchases,
// deposits). Batches, names, duty lists, student counts, per-head amounts, collectors and settings stay.

const KEYS = {
  data: 'nargis-mess-data-v1',
  deposits: 'nargis-mess-deposits-v1',
  expenses: 'nargis-mess-expenses-v1',
  market: 'nargis-mess-market-v1',
}

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value === null || value === undefined ? fallback : value
  } catch {
    return fallback
  }
}

// Returns a copy of the saved data with every batch's payments and handovers emptied.
export function withoutMoneyEntries(data) {
  const collections = {}
  for (const [month, entry] of Object.entries((data && data.collections) || {})) {
    const batches = {}
    for (const [id, row] of Object.entries((entry && entry.batches) || {})) {
      batches[id] = { ...row, payments: [], handovers: [] }
    }
    collections[month] = { ...entry, batches }
  }
  return { ...data, collections }
}

export function countMoneyEntries() {
  const data = read(KEYS.data, {})
  let payments = 0
  let handovers = 0
  for (const entry of Object.values(data.collections || {})) {
    for (const row of Object.values((entry && entry.batches) || {})) {
      payments += Array.isArray(row.payments) ? row.payments.length : 0
      handovers += Array.isArray(row.handovers) ? row.handovers.length : 0
    }
  }
  const list = (key) => {
    const value = read(key, [])
    return Array.isArray(value) ? value.length : 0
  }
  return { payments, handovers, deposits: list(KEYS.deposits), expenses: list(KEYS.expenses), market: list(KEYS.market) }
}

// Writes through localStorage, so the cloud copy follows by itself.
export function clearMoneyEntries() {
  localStorage.setItem(KEYS.data, JSON.stringify(withoutMoneyEntries(read(KEYS.data, {}))))
  localStorage.setItem(KEYS.deposits, '[]')
  localStorage.setItem(KEYS.expenses, '[]')
  localStorage.setItem(KEYS.market, '[]')
}
