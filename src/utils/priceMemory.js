// Price memory for market entry: compare today's unit price with the last purchase of the same item.
// Only a hint: it never blocks saving.
export const PRICE_JUMP = 0.3 // 30%

// Last purchase of an item (same name, same unit) from saved market records, newest date first.
// `skipId` leaves out the record being edited.
export function lastPurchase(markets, name, unit, skipId) {
  const key = String(name || '').trim().toLowerCase()
  if (!key) return null
  let best = null
  for (const m of markets || []) {
    if (skipId && m.id === skipId) continue
    for (const line of m.items || []) {
      if (String(line.name || '').trim().toLowerCase() !== key) continue
      if (unit && line.unit && line.unit !== unit) continue
      const qty = Number(line.quantity), price = Number(line.price)
      if (!(qty > 0) || !(price > 0)) continue
      const date = m.date || ''
      if (!best || date > best.date) best = { date, unit: line.unit || unit || '', unitPrice: price / qty }
    }
  }
  return best
}

// Returns null when there is nothing to compare, else { last, unitPrice, change (fraction), jump (bool) }.
export function comparePrice(markets, draft, skipId) {
  const qty = Number(draft.quantity), price = Number(draft.price)
  if (!(qty > 0) || !(price > 0)) return null
  const last = lastPurchase(markets, draft.name, draft.unit, skipId)
  if (!last) return null
  const unitPrice = price / qty
  const change = (unitPrice - last.unitPrice) / last.unitPrice
  return { last, unitPrice, change, jump: Math.abs(change) > PRICE_JUMP }
}
