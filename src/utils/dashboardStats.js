// Numbers for the dashboard: one month's totals, the comparison with the
// previous month, and the biggest market items. Read-only, nothing is saved.
import { accDate } from './accounting.js'
import { buildItemRows, getPeriod, inRange } from './reportPeriod.js'

const sum = (list) => list.reduce((total, item) => total + (Number(item.amount) || 0), 0)

export function monthTotals(month, deposits, expenses, markets) {
  const { start, end } = getPeriod({ mode: 'month', month })
  const pick = (list) => list.filter((item) => inRange(accDate(item), start, end))
  const deposit = sum(pick(deposits))
  const general = sum(pick(expenses))
  const market = sum(pick(markets))
  const records = pick(deposits).length + pick(expenses).length + pick(markets).length
  return { deposit, general, market, cost: general + market, balance: deposit - general - market, records }
}

// Percent change from `prev` to `now`; null when there is nothing to compare with.
export function percentChange(now, prev) {
  if (!prev) return null
  return ((now - prev) / Math.abs(prev)) * 100
}

export function topItems(month, markets, limit = 5) {
  const period = getPeriod({ mode: 'month', month })
  const inPeriod = markets.filter((m) => inRange(accDate(m), period.start, period.end))
  const before = markets.filter((m) => inRange(accDate(m), period.prevStart, period.prevEnd))
  return buildItemRows(inPeriod, before)
    .filter((row) => row.status !== 'gone')
    .slice(0, limit)
}

export function previousMonth(month) {
  return getPeriod({ mode: 'month', month }).prevStart.slice(0, 7)
}
