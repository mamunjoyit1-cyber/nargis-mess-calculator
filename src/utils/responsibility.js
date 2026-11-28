// Monthly responsibilities: who is manager (full responsibility) and who is
// assistant in a given month. Stored inside the main data object:
//   data.responsibilities = { 'YYYY-MM': { managers: [{id, name}], assistants: [{id, name}] } }
// The saved name is only a fallback for residents who were deleted later.

export function currentMonthKey() {
  return new Date().toLocaleDateString('en-CA').slice(0, 7)
}

export function previousMonthKey(month) {
  const [year, mon] = month.split('-').map(Number)
  const date = new Date(year, mon - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function getMonthResponsibility(data, month) {
  const entry = (data.responsibilities || {})[month] || {}
  const residents = data.residents || []
  const resolve = (list) =>
    (Array.isArray(list) ? list : []).map((person) => {
      const resident = residents.find((item) => item.id === person.id)
      return { id: person.id, name: resident?.name || person.name }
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
