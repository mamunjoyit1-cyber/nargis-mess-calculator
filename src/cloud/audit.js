// "Who changed what": turns one saved change (old text -> new text) into short log lines.
// Pure functions; cloud.js sends the lines to Firestore. Lines hold codes + plain text/numbers,
// the admin screen translates the codes.
const LISTS = {
  'nargis-mess-expenses-v1': 'expense',
  'nargis-mess-market-v1': 'market',
  'nargis-mess-deposits-v1': 'deposit',
  'nargis-mess-notices-v1': 'notice',
}
const MAX_LINES = 6

const parse = (text, fallback) => {
  try {
    const value = JSON.parse(text)
    return value ?? fallback
  } catch {
    return fallback
  }
}
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const label = (item) => String(item.title || item.name || item.text || '').slice(0, 60)

function diffById(area, before, after, entryOf) {
  const out = []
  const oldMap = new Map(before.map((x) => [x.id, x]))
  const newMap = new Map(after.map((x) => [x.id, x]))
  after.forEach((x) => {
    if (!oldMap.has(x.id)) out.push({ area, action: 'add', ...entryOf(x) })
    else if (!same(oldMap.get(x.id), x)) out.push({ area, action: 'edit', ...entryOf(x), oldAmount: num(oldMap.get(x.id).amount) })
  })
  before.forEach((x) => {
    if (!newMap.has(x.id)) out.push({ area, action: 'delete', ...entryOf(x) })
  })
  return out
}

function diffData(before, after) {
  const out = []
  const names = new Map((after.batches || before.batches || []).map((b) => [String(b.id), b.name]))
  const months = new Set([...Object.keys(before.collections || {}), ...Object.keys(after.collections || {})])
  months.forEach((month) => {
    const a = (before.collections || {})[month] || {}
    const b = (after.collections || {})[month] || {}
    if (num(a.perHead) !== num(b.perHead)) out.push({ area: 'collection', action: 'edit', text: `${month} perHead`, amount: num(b.perHead), oldAmount: num(a.perHead) })
    if ((a.deadline || '') !== (b.deadline || '')) out.push({ area: 'collection', action: 'edit', text: `${month} deadline ${b.deadline || '-'}` })
    const ids = new Set([...Object.keys(a.batches || {}), ...Object.keys(b.batches || {})])
    ids.forEach((id) => {
      const x = (a.batches || {})[id] || {}
      const y = (b.batches || {})[id] || {}
      const batch = names.get(id) || id
      if (num(x.students) !== num(y.students)) out.push({ area: 'collection', action: 'edit', text: `${month} ${batch} students ${num(x.students)}→${num(y.students)}` })
      const toEntry = (what) => (p) => ({ text: `${batch} ${p.date || ''}`.trim(), amount: num(p.amount), count: num(p.count) || undefined, what })
      out.push(...diffById('payment', x.payments || [], y.payments || [], toEntry('payment')))
      out.push(...diffById('handover', x.handovers || [], y.handovers || [], (h) => ({ text: `${batch} → ${h.to?.name || ''}`.trim(), amount: num(h.amount) })))
    })
  })
  if (!same(before.responsibilities, after.responsibilities)) out.push({ area: 'duty', action: 'edit', text: '' })
  const oldBatches = before.batches || []
  const newBatches = after.batches || []
  out.push(...diffById('batch', oldBatches, newBatches, (b) => ({ text: String(b.name || '') })))
  if (!same(before.residents, after.residents)) {
    const d = (after.residents || []).length - (before.residents || []).length
    out.push({ area: 'resident', action: d > 0 ? 'add' : d < 0 ? 'delete' : 'edit', text: d ? `${Math.abs(d)}` : '' })
  }
  return out
}

// Returns [] when nothing worth logging changed. Keeps the log short: more than MAX_LINES lines
// become the first lines plus one summary line.
export function describeChange(key, beforeText, afterText) {
  let lines = []
  if (LISTS[key]) {
    const area = LISTS[key]
    const before = parse(beforeText, [])
    const after = parse(afterText, [])
    if (Array.isArray(before) && Array.isArray(after)) {
      lines = diffById(area, before, after, (x) => ({ text: label(x), amount: num(x.amount) || undefined }))
    }
  } else if (key === 'nargis-mess-data-v1') {
    lines = diffData(parse(beforeText, {}), parse(afterText, {}))
  } else if (beforeText !== afterText) {
    lines = [{ area: 'other', action: 'edit', text: key.replace('nargis-mess-', '').replace(/-v\d+$/, '') }]
  }
  if (lines.length > MAX_LINES) {
    const extra = lines.length - MAX_LINES + 1
    lines = [...lines.slice(0, MAX_LINES - 1), { area: 'more', action: 'edit', text: String(extra) }]
  }
  return lines.map((line) => Object.fromEntries(Object.entries(line).filter(([, v]) => v !== undefined)))
}
