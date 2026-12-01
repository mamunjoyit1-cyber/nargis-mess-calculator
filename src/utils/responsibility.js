import { monthDhaka } from './dhaka.js'
// Monthly responsibilities: who is manager (full responsibility) and who is
// assistant in a given month. Stored inside the main data object:
//   data.responsibilities = { 'YYYY-MM': { managers: [{id, name}], assistants: [{id, name}] } }
// The saved name is only a fallback for residents who were deleted later.

export function currentMonthKey() {
  return monthDhaka()
}

export function previousMonthKey(month) {
  const [year, mon] = month.split('-').map(Number)
  const date = new Date(year, mon - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// "name (B3)": the person's batch in brackets when known
export const personLabel = (person) => (person.room ? `${person.name} (${person.room})` : person.name)

export function getMonthResponsibility(data, month) {
  const entry = (data.responsibilities || {})[month] || {}
  const residents = data.residents || []
  // The name saved in THIS month's list wins, so a name changed in March never changes February.
  // (The resident's own name is only used for old entries that saved no name.)
  const resolve = (list) =>
    (Array.isArray(list) ? list : []).map((person) => {
      const resident = residents.find((item) => item.id === person.id)
      return { id: person.id, name: person.name || resident?.name || '', room: resident?.room || person.room || '' }
    })
  const managers = resolve(entry.managers)
  const assistants = resolve(entry.assistants)
  return { managers, assistants, all: [...managers, ...assistants] }
}

// role: 'manager' | 'assistant' | '' (no role). Returns a new data object.
export function withMonthRole(data, month, resident, role) {
  const all = data.responsibilities || {}
  const entry = all[month] || {}
  const without = (list) =>
    (Array.isArray(list) ? list : []).filter((person) => person.id !== resident.id)
  const person = { id: resident.id, name: resident.name }
  const next = {
    managers: without(entry.managers),
    assistants: without(entry.assistants),
  }
  if (role === 'manager') next.managers.push(person)
  if (role === 'assistant') next.assistants.push(person)
  return { ...data, responsibilities: { ...all, [month]: next } }
}

// Changes a person's name in ONE month's list only. Other months keep the name they had.
export function withMonthName(data, month, personId, name) {
  const all = data.responsibilities || {}
  const entry = all[month] || {}
  const rename = (list) =>
    (Array.isArray(list) ? list : []).map((person) => (person.id === personId ? { ...person, name } : person))
  return {
    ...data,
    responsibilities: {
      ...all,
      [month]: { ...entry, managers: rename(entry.managers), assistants: rename(entry.assistants) },
    },
  }
}

export function withCopiedMonth(data, fromMonth, toMonth) {
  const all = data.responsibilities || {}
  const from = all[fromMonth] || {}
  return {
    ...data,
    responsibilities: {
      ...all,
      [toMonth]: {
        managers: [...(from.managers || [])],
        assistants: [...(from.assistants || [])],
      },
    },
  }
}

// Adds many people to one month in one go (used by "paste the list").
// rows: [{ name, room, role }] with role 'manager' | 'assistant'. Existing people (same name and batch)
// are reused instead of duplicated; people already in this month's list are skipped.
// Returns { data, added, skipped }.
export function withBulkPeople(data, month, rows, makeId) {
  let next = data
  let residents = Array.isArray(data.residents) ? [...data.residents] : []
  let added = 0
  let skipped = 0
  for (const row of rows) {
    const name = row.name.trim()
    const existing = residents.find(
      (item) => item.name.trim().toLowerCase() === name.toLowerCase() && item.room === row.room
    )
    const current = getMonthResponsibility(next, month)
    if (existing && current.all.some((person) => person.id === existing.id)) {
      skipped += 1
      continue
    }
    const resident = existing || {
      id: makeId(),
      name,
      batch: row.role === 'manager' ? 'Senior Group' : 'Junior Group',
      room: row.room,
      status: 'Active',
    }
    if (!existing) residents = [...residents, resident]
    next = withMonthRole({ ...next, residents }, month, resident, row.role)
    added += 1
  }
  return { data: next, added, skipped }
}

// Reads pasted text, one person per line: name, batch, role (role optional).
// Separators: comma, tab, "|" or "،". Role words: manager / senior / ম্যানেজার / সিনিয়র.
export function parsePeopleLines(text, batchNames) {
  const known = new Set(batchNames)
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split(/[,\t|،]/).map((part) => part.trim())
      const name = parts[0] || ''
      const room = parts[1] || ''
      const roleText = (parts[2] || '').toLowerCase()
      const role = /manager|senior|ম্যানেজার|সিনিয়র/.test(roleText) ? 'manager' : 'assistant'
      let error = ''
      if (!name) error = 'name'
      else if (!room) error = 'batch'
      else if (!known.has(room)) error = 'unknownBatch'
      return { index, line, name, room, role, error }
    })
}
