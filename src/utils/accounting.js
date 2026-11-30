// A market entry can be counted in another month than the day it was bought
// (for example bought on 30 November for December's mess): `forMonth` = 'YYYY-MM'.
// Every month total / report uses this "counting date"; screens still show the real date.
export function accDate(item) {
  const date = String(item?.date || '')
  const forMonth = String(item?.forMonth || '')
  if (/^\d{4}-\d{2}$/.test(forMonth) && forMonth !== date.slice(0, 7)) return `${forMonth}-01`
  return date
}
