// Numbers for the monthly statement: expense by category, cost per head, leftover.
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
import { accDate } from './accounting.js'
const inMonth = (item, month) => String(accDate(item) || '').slice(0, 7) === month

// [{ name, amount }] biggest first. Market lines are split by their own category;
// a market record with no lines counts as one "বাজার" amount.
export function expenseByCategory(month, expenses, markets, marketLabel = 'বাজার') {
  const map = new Map()
  const add = (name, amount) => {
    if (!(amount > 0)) return
    map.set(name, (map.get(name) || 0) + amount)
  }
  expenses.filter((e) => inMonth(e, month)).forEach((e) => add(e.category || 'অন্যান্য', num(e.amount)))
  markets.filter((m) => inMonth(m, month)).forEach((m) => {
    if (Array.isArray(m.items) && m.items.length) m.items.forEach((l) => add(l.category || marketLabel, num(l.price)))
    else add(marketLabel, num(m.amount))
  })
  return [...map.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
}

// Cost per head = whole month's expense / total students of that month.
export function statementTotals(month, expenses, markets, collection) {
  const general = expenses.filter((e) => inMonth(e, month)).reduce((s, e) => s + num(e.amount), 0)
  const market = markets.filter((m) => inMonth(m, month)).reduce((s, m) => s + num(m.amount), 0)
  const spent = general + market
  const students = collection.totals.students
  const collected = collection.totals.collected
  return { general, market, spent, students, collected, perHead: students > 0 ? spent / students : 0, leftover: collected - spent }
}
