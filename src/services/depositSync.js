const DEPOSIT_KEY = 'nargis-mess-deposits-v1'

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(DEPOSIT_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function write(list) {
  localStorage.setItem(DEPOSIT_KEY, JSON.stringify(list))
}

// How many deposits belong to this resident, and their total.
export function getResidentDepositSummary(residentId) {
  const own = read().filter((d) => d.residentId === residentId)
  return {
    count: own.length,
    total: own.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
  }
}

// After a resident's name / group / batch changes, update the snapshot stored on their deposits.
export function syncResidentToDeposits(resident) {
  const list = read()
  let changed = false
  const next = list.map((d) => {
    if (d.residentId !== resident.id) return d
    if (d.name === resident.name && d.group === resident.batch && d.batch === resident.room) return d
    changed = true
    return { ...d, name: resident.name, group: resident.batch, batch: resident.room }
  })
  if (changed) write(next)
}

// After a batch is renamed, update the batch label on deposits that used the old name.
export function renameBatchInDeposits(oldName, newName) {
  if (!oldName || oldName === newName) return
  const list = read()
  let changed = false
  const next = list.map((d) => {
    if (d.batch !== oldName) return d
    changed = true
    return { ...d, batch: newName }
  })
  if (changed) write(next)
}
