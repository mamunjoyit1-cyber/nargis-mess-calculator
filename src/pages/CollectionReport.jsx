import { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { useMessData } from '../store/messData.js'
import { useLanguage } from '../i18n/useLanguage.js'
import { currentMonthKey, getMonthResponsibility } from '../utils/responsibility.js'
import { computeCollection, computeManagerCash, readExpenses, readMarkets } from '../utils/collection.js'
import { makeSheetPdf } from '../utils/sheetPdf.js'

const COLLEGE_NAME = 'Nargis Memorial Nursing College'

const money = (amount) =>
  `৳${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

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

// Collection report of one month: the batch table, each payment, the handovers to
// the managers and the cash left in their hands. Reads only; nothing is saved here.
function CollectionReport() {
  const { t, isEnglish } = useLanguage()
  const [data] = useMessData()
  const sheetRef = useRef(null)
  const [month, setMonth] = useState(currentMonthKey)
  const [expenses] = useState(readExpenses)
  const [markets] = useState(readMarkets)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [pdfFile, setPdfFile] = useState(null)

  const result = useMemo(() => computeCollection(data, month), [data, month])
  const cash = useMemo(
    () => computeManagerCash(data, month, expenses, markets),
    [data, month, expenses, markets]
  )
  const team = useMemo(() => getMonthResponsibility(data, month), [data, month])
  const managerNames = team.managers.map((p) => p.name).join(', ')
  const assistantNames = team.assistants.map((p) => p.name).join(', ')

  const periodLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(
    isEnglish ? 'en-US' : 'bn-BD',
    { month: 'long', year: 'numeric' }
  )

  const payments = result.rows.flatMap((row) =>
    row.payments.map((p) => ({ ...p, batchName: row.batch.name }))
  ).sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const handovers = result.rows.flatMap((row) =>
    row.handovers.map((h) => ({ ...h, batchName: row.batch.name, collectorName: row.collector?.name || '' }))
  ).sort((a, b) => String(a.date).localeCompare(String(b.date)))

  const { totals } = result

  function exportExcel() {
    try {
      const head = [
        t('coll.colBatch'), t('coll.colStudents'), t('coll.colPerHead'), t('coll.colExpected'),
        t('coll.colPaidCount'), t('coll.colCollected'), t('coll.colDueCount'), t('coll.colDueAmount'),
        t('coll.colPrevDue'), t('coll.collector'), t('coll.totalHanded'), t('coll.withCollector'),
      ]
      const rows = result.rows.map((row) => [
        row.batch.name, row.students, result.perHead, row.expected, row.paidCount, row.collected,
        row.dueCount, row.dueAmount, row.prevDue, row.collector?.name || '', row.handed, row.withCollector,
      ])
      result.others.filter((o) => Number(o.amount) > 0).forEach((o) => {
        rows.push([o.name, '', '', '', '', o.amount, '', '', '', '', '', ''])
      })
      rows.push([
        t('coll.total'), totals.students, '', totals.expected, totals.paidCount, totals.collected,
        totals.dueCount, totals.dueAmount, totals.prevDue, '', totals.handed, totals.withCollector,
      ])
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([head, ...rows]), t('collrep.excelSheet'))
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet([
          [t('collrep.colDate'), t('coll.colBatch'), t('collrep.colCount'), t('collrep.colAmount')],
          ...payments.map((p) => [p.date, p.batchName, Number(p.count) || 0, Number(p.amount) || 0]),
        ]),
        t('collrep.excelPayments')
      )
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet([
          [t('collrep.colDate'), t('coll.colBatch'), t('coll.collector'), t('collrep.colTo'), t('collrep.colAmount')],
          ...handovers.map((h) => [h.date, h.batchName, h.collectorName, h.to?.name || '', Number(h.amount) || 0]),
        ]),
        t('collrep.excelHandovers')
      )
      const out = XLSX.write(book, { bookType: 'xlsx', type: 'array' })
      downloadBlob(
        new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `Nargis-Collection-Report-${month}.xlsx`
      )
      setStatus(t('report.excelDone'))
    } catch (error) {
      console.error(error)
      setStatus(t('report.excelFail'))
    }
  }

  const summaryText = () => {
    const rows = result.rows
      .map((row) =>
        t('collrep.waRow', {
          name: row.batch.name,
          paid: row.paidCount,
          students: row.students,
          collected: row.collected.toLocaleString('en-IN'),
          dueCount: row.dueCount,
          due: row.dueAmount.toLocaleString('en-IN'),
        })
      )
      .join('\n')
    return t('collrep.waText', {
      college: COLLEGE_NAME,
      period: periodLabel,
      students: totals.students,
      expected: totals.expected.toLocaleString('en-IN'),
      collected: totals.collected.toLocaleString('en-IN'),
      paid: totals.paidCount,
      due: totals.dueAmount.toLocaleString('en-IN'),
      dueCount: totals.dueCount,
      rows,
      inHand: cash.inHand.toLocaleString('en-IN'),
    })
  }

  // Opens WhatsApp with the summary typed in; the person picks the chat and presses send.
  function sendWhatsAppText() {
    window.open(`https://wa.me/?text=${encodeURIComponent(summaryText())}`, '_blank', 'noopener')
  }

  // Two steps: making the PDF takes a moment and the phone only allows the share sheet
  // right after a tap, so the PDF is made first and shared with the second tap.
  async function preparePdfShare() {
    setBusy(true)
    setStatus(t('report.pdfWorking'))
    try {
      const blob = await makeSheetPdf(sheetRef.current)
      setPdfFile(new File([blob], `Nargis-Collection-Report-${month}.pdf`, { type: 'application/pdf' }))
      setStatus(t('collrep.waPdfReady'))
    } catch (error) {
      console.error(error)
      setStatus(t('report.pdfFail'))
    } finally {
      setBusy(false)
    }
  }

  async function sharePdf() {
    if (!pdfFile) return
    const payload = { files: [pdfFile], title: t('collrep.title'), text: summaryText() }
    if (navigator.canShare && navigator.canShare(payload)) {
      try {
        await navigator.share(payload)
      } catch (error) {
        if (error?.name !== 'AbortError') console.error(error)
      }
      return
    }
    downloadBlob(pdfFile, pdfFile.name)
    setStatus(t('collrep.waNoFileShare'))
  }

  async function exportPDF() {
    setBusy(true)
    setStatus(t('report.pdfWorking'))
    try {
      downloadBlob(await makeSheetPdf(sheetRef.current), `Nargis-Collection-Report-${month}.pdf`)
      setStatus(t('collrep.pdfDone'))
    } catch (error) {
      console.error(error)
      setStatus(t('report.pdfFail'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="resident-page report-page">
      <div className="resident-heading no-print">
        <div>
          <h2>{t('collrep.title')}</h2>
          <p>{t('collrep.subtitle')}</p>
        </div>
        <div className="resident-actions report-actions">
          <button type="button" onClick={exportExcel} disabled={busy}>
            {t('report.excelBtn')}
          </button>
          <button type="button" className="primary-button" onClick={exportPDF} disabled={busy}>
            {busy ? t('report.working') : t('report.pdfBtn')}
          </button>
          <button type="button" onClick={sendWhatsAppText} disabled={busy}>
            {t('collrep.waSendText')}
          </button>
          <button type="button" onClick={preparePdfShare} disabled={busy}>
            {t('collrep.waPreparePdf')}
          </button>
          {pdfFile && (
            <button type="button" className="primary-button" onClick={sharePdf}>
              {t('collrep.waSharePdf')}
            </button>
          )}
        </div>
      </div>

      <div className="resident-panel report-filter-panel no-print">
        <label htmlFor="collrep-month">{t('coll.month')}</label>
        <input
          id="collrep-month"
          type="month"
          value={month}
          onChange={(event) => {
            if (event.target.value) setMonth(event.target.value)
            setPdfFile(null)
          }}
        />
        {status && <p role="status">{status}</p>}
      </div>

      <div ref={sheetRef} className="report-print-area">
        <div className="sheet-head">
          <img className="sheet-logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <div>
            <h2 className="sheet-college">{COLLEGE_NAME}</h2>
            <div className="sheet-sub">{t('collrep.sheetSubtitle', { period: periodLabel })}</div>
            {managerNames && (
              <div className="sheet-team">
                {t('report.teamManagers')}: <strong>{managerNames}</strong>
              </div>
            )}
            {assistantNames && (
              <div className="sheet-team">
                {t('report.teamAssistants')}: <strong>{assistantNames}</strong>
              </div>
            )}
          </div>
        </div>

        <div className="sheet-summary">
          <div className="sheet-cell">
            <span>{t('collrep.summaryStudents')}</span>
            <strong>{totals.students}</strong>
            <small>{t('collrep.summaryStudentsNote', { count: result.rows.length })}</small>
          </div>
          <div className="sheet-cell">
            <span>{t('collrep.summaryExpected')}</span>
            <strong>{money(totals.expected)}</strong>
            <small>{t('collrep.summaryExpectedNote', { amount: result.perHead })}</small>
          </div>
          <div className="sheet-cell">
            <span>{t('collrep.summaryCollected')}</span>
            <strong>{money(totals.collected)}</strong>
            <small>{t('collrep.summaryCollectedNote', { count: totals.paidCount })}</small>
          </div>
          <div className="sheet-cell">
            <span>{t('collrep.summaryDue')}</span>
            <strong>{money(totals.dueAmount)}</strong>
            <small>{t('collrep.summaryDueNote', { count: totals.dueCount })}</small>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('collrep.tableTitle')}</h3>
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('coll.colStudents')}</th>
                  <th>{t('coll.colPerHead')}</th>
                  <th>{t('coll.colExpected')}</th>
                  <th>{t('coll.colPaidCount')}</th>
                  <th>{t('coll.colCollected')}</th>
                  <th>{t('coll.colDueCount')}</th>
                  <th>{t('coll.colDueAmount')}</th>
                  <th>{t('coll.colPrevDue')}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.batch.id}>
                    <td>{row.batch.name}</td>
                    <td>{row.students}</td>
                    <td>{money(result.perHead)}</td>
                    <td>{money(row.expected)}</td>
                    <td>{row.paidCount}</td>
                    <td>{money(row.collected)}</td>
                    <td>{row.dueCount}</td>
                    <td>{money(row.dueAmount)}</td>
                    <td>{row.prevDue ? money(row.prevDue) : '-'}</td>
                  </tr>
                ))}
                {result.rows.length === 0 && (
                  <tr>
                    <td colSpan="9">{t('collrep.noBatches')}</td>
                  </tr>
                )}
                {result.others.filter((o) => Number(o.amount) > 0).map((o) => (
                  <tr key={o.id}>
                    <td>{o.name}</td><td>-</td><td>-</td><td>-</td><td>-</td><td>{money(o.amount)}</td><td>-</td><td>-</td><td>-</td>
                  </tr>
                ))}
                {(result.rows.length > 0 || totals.others > 0) && (
                  <tr className="collrep-total">
                    <td>{t('coll.total')}</td>
                    <td>{totals.students}</td>
                    <td>-</td>
                    <td>{money(totals.expected)}</td>
                    <td>{totals.paidCount}</td>
                    <td>{money(totals.collected)}</td>
                    <td>{totals.dueCount}</td>
                    <td>{money(totals.dueAmount)}</td>
                    <td>{totals.prevDue ? money(totals.prevDue) : '-'}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('collrep.payTitle')}</h3>
          <p>{t('collrep.payHint')}</p>
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('collrep.colDate')}</th>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('collrep.colCount')}</th>
                  <th>{t('collrep.colAmount')}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.date}</td>
                    <td>{p.batchName}</td>
                    <td>{Number(p.count) || 0}</td>
                    <td>{money(p.amount)}</td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan="4">{t('coll.noPayments')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('collrep.handTitle')}</h3>
          <p>{t('collrep.handHint')}</p>
          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('collrep.colDate')}</th>
                  <th>{t('coll.colBatch')}</th>
                  <th>{t('coll.collector')}</th>
                  <th>{t('collrep.colTo')}</th>
                  <th>{t('collrep.colAmount')}</th>
                </tr>
              </thead>
              <tbody>
                {handovers.map((h) => (
                  <tr key={h.id}>
                    <td>{h.date}</td>
                    <td>{h.batchName}</td>
                    <td>{h.collectorName || '-'}</td>
                    <td>{h.to?.name || '-'}</td>
                    <td>{money(h.amount)}</td>
                  </tr>
                ))}
                {handovers.length === 0 && (
                  <tr>
                    <td colSpan="5">{t('coll.noHandovers')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="sheet-summary collrep-cash">
          <div className="sheet-cell" style={{ gridColumn: '1 / -1' }}>
            <span>{t('coll.cashTitle')}</span>
            <small>{t('collrep.cashHint')}</small>
          </div>
          <div className="sheet-cell">
            <span>{t('coll.cashReceived')}</span>
            <strong>{money(cash.monthReceived)}</strong>
          </div>
          <div className="sheet-cell">
            <span>{t('coll.cashSpent')}</span>
            <strong>{money(cash.monthSpent)}</strong>
          </div>
          <div className="sheet-cell">
            <span>{t('collrep.cashReceivedAll')}</span>
            <strong>{money(cash.receivedToDate)}</strong>
          </div>
          <div className="sheet-cell">
            <span>{t('collrep.cashSpentAll')}</span>
            <strong>{money(cash.spentToDate)}</strong>
          </div>
          <div className="sheet-cell" style={{ gridColumn: '1 / -1' }}>
            <span>{t('coll.cashInHand')}</span>
            <strong>{money(cash.inHand)}</strong>
          </div>
        </div>

        <p className="report-note">{t('collrep.note')}</p>
      </div>
    </div>
  )
}

export default CollectionReport
