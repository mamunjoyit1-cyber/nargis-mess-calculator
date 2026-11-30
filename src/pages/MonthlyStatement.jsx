import { useMemo, useRef, useState } from 'react'
import { useMessData } from '../store/messData.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { currentMonthKey, getMonthResponsibility } from '../utils/responsibility.js'
import { computeCollection, readExpenses, readMarkets } from '../utils/collection.js'
import { expenseByCategory, statementTotals } from '../utils/statement.js'
import { makeSheetPdf } from '../utils/sheetPdf.js'

const COLLEGE_NAME = 'Nargis Memorial Nursing College'
const COLORS = ['#0f766e', '#d97706', '#2563eb', '#be185d', '#7c3aed', '#65a30d', '#dc2626', '#0891b2', '#78716c']
const money = (a) => `৳${Number(a || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// SVG donut; the table next to it carries the same numbers (colour is never the only cue).
function Donut({ slices }) {
  const total = slices.reduce((s, x) => s + x.amount, 0)
  const R = 15.9155 // circumference 100
  const parts = slices.map((s) => (s.amount / total) * 100)
  const starts = parts.map((_, i) => 25 - parts.slice(0, i).reduce((x, y) => x + y, 0))
  return (
    <svg viewBox="0 0 42 42" width="170" height="170" role="img" aria-label="expense chart">
      <circle cx="21" cy="21" r={R} fill="none" stroke="#e5e7eb" strokeWidth="6" />
      {slices.map((s, i) => (
        <circle key={s.name} cx="21" cy="21" r={R} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="6"
          strokeDasharray={`${parts[i]} ${100 - parts[i]}`} strokeDashoffset={starts[i]} />
      ))}
    </svg>
  )
}

// Monthly statement: income, expense by category with a chart, cost per head, leftover.
function MonthlyStatement() {
  const { t, isEnglish } = useLanguage()
  const [data] = useMessData()
  const sheetRef = useRef(null)
  const [month, setMonth] = useState(currentMonthKey)
  const [expenses] = useState(readExpenses)
  const [markets] = useState(readMarkets)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [pdfFile, setPdfFile] = useState(null)

  const collection = useMemo(() => computeCollection(data, month), [data, month])
  const totals = useMemo(() => statementTotals(month, expenses, markets, collection), [month, expenses, markets, collection])
  const cats = useMemo(() => expenseByCategory(month, expenses, markets, t('stmt.market')), [month, expenses, markets, t])
  const team = useMemo(() => getMonthResponsibility(data, month), [data, month])
  const managerNames = team.managers.map((p) => p.name).join(', ')
  const assistantNames = team.assistants.map((p) => p.name).join(', ')
  const periodLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(isEnglish ? 'en-US' : 'bn-BD', { month: 'long', year: 'numeric' })
  const catTotal = cats.reduce((s, c) => s + c.amount, 0)
  const fileName = `Nargis-Statement-${month}.pdf`

  const summaryText = () => t('stmt.waText', {
    college: COLLEGE_NAME, period: periodLabel, collected: totals.collected.toLocaleString('en-IN'),
    spent: totals.spent.toLocaleString('en-IN'), students: totals.students,
    perHead: Math.round(totals.perHead).toLocaleString('en-IN'), leftover: totals.leftover.toLocaleString('en-IN'),
  })

  async function exportPDF() {
    setBusy(true); setStatus(t('report.pdfWorking'))
    try { downloadBlob(await makeSheetPdf(sheetRef.current), fileName); setStatus(t('collrep.pdfDone')) }
    catch (e) { console.error(e); setStatus(t('report.pdfFail')) }
    finally { setBusy(false) }
  }
  async function preparePdfShare() {
    setBusy(true); setStatus(t('report.pdfWorking'))
    try {
      const blob = await makeSheetPdf(sheetRef.current)
      setPdfFile(new File([blob], fileName, { type: 'application/pdf' })); setStatus(t('collrep.waPdfReady'))
    } catch (e) { console.error(e); setStatus(t('report.pdfFail')) }
    finally { setBusy(false) }
  }
  async function sharePdf() {
    if (!pdfFile) return
    const payload = { files: [pdfFile], title: t('stmt.title'), text: summaryText() }
    if (navigator.canShare && navigator.canShare(payload)) {
      try { await navigator.share(payload) } catch (e) { if (e?.name !== 'AbortError') console.error(e) }
      return
    }
    downloadBlob(pdfFile, pdfFile.name); setStatus(t('collrep.waNoFileShare'))
  }

  return (
    <div className="resident-page report-page">
      <div className="resident-heading no-print">
        <div><h2>{t('stmt.title')}</h2><p>{t('stmt.subtitle')}</p></div>
        <div className="resident-actions report-actions">
          <button type="button" className="primary-button" onClick={exportPDF} disabled={busy}>{busy ? t('report.working') : t('report.pdfBtn')}</button>
          <button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(summaryText())}`, '_blank', 'noopener')} disabled={busy}>{t('collrep.waSendText')}</button>
          <button type="button" onClick={preparePdfShare} disabled={busy}>{t('collrep.waPreparePdf')}</button>
          {pdfFile && <button type="button" className="primary-button" onClick={sharePdf}>{t('collrep.waSharePdf')}</button>}
        </div>
      </div>

      <div className="resident-panel report-filter-panel no-print">
        <label htmlFor="stmt-month">{t('coll.month')}</label>
        <input id="stmt-month" type="month" value={month} onChange={(e) => { if (e.target.value) setMonth(e.target.value); setPdfFile(null) }} />
        {status && <p role="status">{status}</p>}
      </div>

      <div ref={sheetRef} className="report-print-area">
        <div className="sheet-head">
          <img className="sheet-logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <div>
            <h2 className="sheet-college">{COLLEGE_NAME}</h2>
            <div className="sheet-sub">{t('stmt.sheetSubtitle', { period: periodLabel })}</div>
            {managerNames && <div className="sheet-team">{t('report.teamManagers')}: <strong>{managerNames}</strong></div>}
            {assistantNames && <div className="sheet-team">{t('report.teamAssistants')}: <strong>{assistantNames}</strong></div>}
          </div>
        </div>

        <div className="sheet-summary">
          <div className="sheet-cell"><span>{t('stmt.collected')}</span><strong>{money(totals.collected)}</strong></div>
          <div className="sheet-cell"><span>{t('stmt.spent')}</span><strong>{money(totals.spent)}</strong>
            <small>{t('stmt.spentNote', { general: money(totals.general), market: money(totals.market) })}</small></div>
          <div className="sheet-cell"><span>{t('stmt.perHead')}</span><strong>{money(Math.round(totals.perHead * 100) / 100)}</strong>
            <small>{t('stmt.perHeadNote', { students: totals.students })}</small></div>
          <div className="sheet-cell"><span>{totals.leftover >= 0 ? t('stmt.leftover') : t('stmt.shortfall')}</span><strong>{money(Math.abs(totals.leftover))}</strong></div>
        </div>

        <div className="resident-panel">
          <h3>{t('stmt.catTitle')}</h3>
          {cats.length === 0 ? <p>{t('stmt.noExpense')}</p> : (
            <div className="stmt-chart">
              <Donut slices={cats} />
              <table className="history-table">
                <thead><tr><th>{t('stmt.colCategory')}</th><th>{t('stmt.colAmount')}</th><th>%</th></tr></thead>
                <tbody>
                  {cats.map((c, i) => (
                    <tr key={c.name}>
                      <td><span className="coll-dot" style={{ background: COLORS[i % COLORS.length] }} />{c.name}</td>
                      <td>{money(c.amount)}</td>
                      <td>{Math.round((c.amount / catTotal) * 100)}%</td>
                    </tr>
                  ))}
                  <tr className="collrep-total"><td>{t('coll.total')}</td><td>{money(catTotal)}</td><td>100%</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="resident-panel">
          <h3>{t('collrep.tableTitle')}</h3>
          <div className="table-wrap">
            <table className="history-table">
              <thead><tr><th>{t('coll.colBatch')}</th><th>{t('coll.colStudents')}</th><th>{t('coll.colExpected')}</th><th>{t('coll.colCollected')}</th><th>{t('coll.colDueAmount')}</th></tr></thead>
              <tbody>
                {collection.rows.map((r) => (
                  <tr key={r.batch.id}><td>{r.batch.name}</td><td>{r.students}</td><td>{money(r.expected)}</td><td>{money(r.collected)}</td><td>{money(r.dueAmount)}</td></tr>
                ))}
                {collection.rows.length === 0 && <tr><td colSpan="5">{t('collrep.noBatches')}</td></tr>}
                {collection.others.filter((o) => Number(o.amount) > 0).map((o) => (
                  <tr key={o.id}><td>{o.name}</td><td>—</td><td>—</td><td>{money(o.amount)}</td><td>—</td></tr>
                ))}
                {(collection.rows.length > 0 || collection.totals.others > 0) && (
                  <tr className="collrep-total"><td>{t('coll.total')}</td><td>{collection.totals.students}</td><td>{money(collection.totals.expected)}</td><td>{money(collection.totals.collected)}</td><td>{money(collection.totals.dueAmount)}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="report-note">{t('stmt.note')}</p>
      </div>
    </div>
  )
}

export default MonthlyStatement
