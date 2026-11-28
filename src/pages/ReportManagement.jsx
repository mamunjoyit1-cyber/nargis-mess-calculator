
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAllReceipts } from '../services/receiptStorage.js'
import { useLanguage } from '../i18n/useLanguage.js'
import {
  getPeriod,
  inRange,
  todayKey,
  buildItemRows,
  buildDayRows,
} from '../utils/reportPeriod.js'
import * as XLSX from 'xlsx'
import html2canvas from 'html2canvas'
import { PDFDocument } from 'pdf-lib'

const DEPOSIT_KEY = 'nargis-mess-deposits-v1'
const EXPENSE_KEY = 'nargis-mess-expenses-v1'
const MARKET_KEY = 'nargis-mess-market-v1'

const A4_WIDTH = 595.28
const A4_HEIGHT = 841.89

function readStorage(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function formatMoney(amount) {
  return `৳${Number(amount || 0).toLocaleString('en-IN')}`
}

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

function makeExcelFile({
  t,
  tv,
  periodLabel,
  deposits,
  expenses,
  markets,
  receipts,
  categorySummary,
  residentSummary,
  itemRows,
  dayRows,
  totalDeposit,
  totalExpense,
  totalMarket,
  balance,
}) {
  const workbook = XLSX.utils.book_new()

  const summarySheet = [
    [t('xl.title')],
    [t('xl.month'), periodLabel],
    [],
    [t('xl.particulars'), t('xl.amount')],
    [t('report.totalDeposit'), totalDeposit],
    [t('report.generalExpense'), totalExpense],
    [t('report.totalMarket'), totalMarket],
    [t('report.balance'), balance],
    [],
    [t('xl.depositRecords'), deposits.length],
    [t('xl.expenseRecords'), expenses.length],
    [t('xl.marketRecords'), markets.length],
    [t('xl.savedReceipts'), receipts.length],
  ]

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(summarySheet),
    t('xl.sheetSummary')
  )

  const depositRows = deposits.map((item) => ({
    [t('report.colResident')]: item.name || '',
    [t('report.colGroup')]: tv('group', item.group || ''),
    [t('report.colBatch')]: item.batch || '',
    [t('report.colDate')]: item.date || '',
    [t('report.colAmount')]: Number(item.amount || 0),
    [t('xl.colNote')]: item.note || '',
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(depositRows),
    t('xl.sheetDeposits')
  )

  const expenseRows = expenses.map((item) => ({
    [t('xl.colTitle')]: item.title || '',
    [t('report.colCategory')]: tv('category', item.category || ''),
    [t('report.colDate')]: item.date || '',
    [t('report.colAmount')]: Number(item.amount || 0),
    [t('xl.colNote')]: item.note || '',
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(expenseRows),
    t('xl.sheetExpenses')
  )

  const marketRows = markets.map((item) => ({
    [t('report.colDate')]: item.date || '',
    [t('xl.colDescription')]: item.title || '',
    [t('report.colShop')]: item.shop || '',
    [t('report.colAmount')]: Number(item.amount || 0),
    [t('xl.colNote')]: item.note || '',
    [t('xl.colReceiptCount')]: receipts.filter(
      (receipt) => receipt.marketId === item.id
    ).length,
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(marketRows),
    t('xl.sheetMarket')
  )

  const receiptRows = receipts.map((item) => ({
    [t('report.colDate')]: item.date || '',
    [t('report.colFileName')]: item.name || '',
    [t('report.colFileType')]: item.type || '',
    [t('xl.colMarketId')]: item.marketId || '',
    [t('xl.colSizeKB')]: Math.round(Number(item.size || 0) / 1024),
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(receiptRows),
    t('xl.sheetReceipts')
  )

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      [t('report.colCategory'), t('xl.colTotalAmount')],
      ...categorySummary.map(([category, amount]) => [
        tv('category', category),
        amount,
      ]),
    ]),
    t('xl.sheetCategory')
  )

  const residentRows = residentSummary.map((item) => ({
    [t('report.colResident')]: item.name,
    [t('report.colGroup')]: tv('group', item.group),
    [t('report.colBatch')]: item.batch,
    [t('xl.colTotalDeposit')]: item.amount,
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(residentRows),
    t('xl.sheetResident')
  )

  const itemSheet = itemRows.map((row) => ({
    [t('report.colItem')]: tv('marketItem', row.name),
    [t('report.colQty')]: row.status === 'gone' ? '' : row.qty,
    [t('xl.colUnit')]: tv('unit', row.unit),
    [t('report.colAmount')]: row.status === 'gone' ? '' : row.amount,
    [t('report.colUnitPrice')]: row.status === 'gone' ? '' : Math.round(row.unitPrice * 100) / 100,
    [t('report.colPrevQty')]: row.prevQty === null ? '' : row.prevQty,
    [t('report.colDiff')]: diffText(row, t, tv),
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(itemSheet),
    t('xl.sheetItems')
  )

  const daySheet = dayRows.map((row) => ({
    [t('report.colDate')]: row.date,
    [t('report.colDeposit')]: row.deposit,
    [t('report.colSpend')]: row.spend,
    [t('report.colDetails')]: row.details.map((detail) => detailText(detail, t, tv)).join('\n'),
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(daySheet),
    t('xl.sheetDays')
  )

  const excelBuffer = XLSX.write(workbook, {
    bookType: 'xlsx',
    type: 'array',
  })

  return new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

async function makePDFFile(reportElement, receipts) {
  if (!reportElement) {
    throw new Error('Report element not found')
  }

  const pdf = await PDFDocument.create()

  const canvas = await html2canvas(reportElement, {
    scale: 1.5,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  })

  const pageHeightPixels = Math.floor(
    canvas.width * (A4_HEIGHT / A4_WIDTH)
  )

  let currentY = 0

  while (currentY < canvas.height) {
    const sliceHeight = Math.min(
      pageHeightPixels,
      canvas.height - currentY
    )

    const pageCanvas = document.createElement('canvas')
    pageCanvas.width = canvas.width
    pageCanvas.height = sliceHeight

    const context = pageCanvas.getContext('2d')

    context.drawImage(
      canvas,
      0,
      currentY,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight
    )

    const imageBytes = await new Promise((resolve, reject) => {
      pageCanvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error('Report image conversion failed'))
          return
        }

        resolve(await blob.arrayBuffer())
      }, 'image/png')
    })

    const image = await pdf.embedPng(imageBytes)
    const page = pdf.addPage([A4_WIDTH, A4_HEIGHT])

    const imageHeight =
      sliceHeight * (A4_WIDTH / canvas.width)

    page.drawImage(image, {
      x: 0,
      y: A4_HEIGHT - imageHeight,
      width: A4_WIDTH,
      height: imageHeight,
    })

    currentY += sliceHeight
  }

  let addedReceiptCount = 0
  let skippedReceiptCount = 0

  for (const receipt of receipts) {
    try {
      if (!receipt.file) {
        skippedReceiptCount++
        continue
      }

      const type = (
        receipt.type ||
        receipt.file.type ||
        ''
      ).toLowerCase()

      if (
        type.includes('pdf') ||
        receipt.name?.toLowerCase().endsWith('.pdf')
      ) {
        const receiptBytes = await receipt.file.arrayBuffer()
        const sourcePDF = await PDFDocument.load(receiptBytes)

        const copiedPages = await pdf.copyPages(
          sourcePDF,
          sourcePDF.getPageIndices()
        )

        copiedPages.forEach((page) => pdf.addPage(page))
        addedReceiptCount += copiedPages.length
      } else if (type.startsWith('image/')) {
        const bitmap = await createImageBitmap(receipt.file)

        const imageCanvas = document.createElement('canvas')
        imageCanvas.width = bitmap.width
        imageCanvas.height = bitmap.height

        const context = imageCanvas.getContext('2d')
        context.drawImage(bitmap, 0, 0)
        bitmap.close()

        const imageBytes = await new Promise((resolve, reject) => {
          imageCanvas.toBlob(async (blob) => {
            if (!blob) {
              reject(new Error('Receipt image conversion failed'))
              return
            }

            resolve(await blob.arrayBuffer())
          }, 'image/png')
        })

        const image = await pdf.embedPng(imageBytes)
        const page = pdf.addPage([A4_WIDTH, A4_HEIGHT])

        const margin = 28
        const maxWidth = A4_WIDTH - margin * 2
        const maxHeight = A4_HEIGHT - margin * 2

        const scale = Math.min(
          maxWidth / image.width,
          maxHeight / image.height
        )

        const width = image.width * scale
        const height = image.height * scale

        page.drawImage(image, {
          x: (A4_WIDTH - width) / 2,
          y: (A4_HEIGHT - height) / 2,
          width,
          height,
        })

        addedReceiptCount++
      } else {
        skippedReceiptCount++
      }
    } catch (error) {
      console.error('Receipt PDF error:', receipt.name, error)
      skippedReceiptCount++
    }
  }

  const pdfBytes = await pdf.save()

  return {
    blob: new Blob([pdfBytes], { type: 'application/pdf' }),
    addedReceiptCount,
    skippedReceiptCount,
  }
}

const STAFF_BUYER = 'হোস্টেল বুয়া / স্টাফ'

function formatQty(value) {
  return Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

function diffText(row, t, tv) {
  if (row.status === 'new') return t('report.diffNew')
  if (row.status === 'unit') return t('report.diffUnit')
  if (row.status === 'gone') return t('report.diffGone')
  if (row.status === 'same') return t('report.diffSame')
  const sign = row.diffQty > 0 ? '+' : '−'
  const pct = row.diffPct === null ? '' : ` (${sign}${Math.abs(Math.round(row.diffPct))}%)`
  return `${sign}${formatQty(Math.abs(row.diffQty))} ${tv('unit', row.unit)}${pct}`
}

function detailText(detail, t, tv) {
  if (detail.kind === 'expense') {
    return `${t('report.generalExpense')} · ${tv('category', detail.category)}: ${detail.title} — ${formatMoney(detail.amount)}`
  }
  const who = detail.buyer ? ` [${detail.buyer}]` : ''
  const qty = detail.unit ? ` (${formatQty(detail.qty)} ${tv('unit', detail.unit)})` : ''
  return `${tv('marketItem', detail.title)}${qty}: ${formatMoney(detail.amount)}${who}`
}

function ReportManagement() {
  const { t, tv } = useLanguage()
  const buyerLabel = useCallback(
    (name) => (name === STAFF_BUYER ? t('market.staff') : name),
    [t]
  )
  const reportRef = useRef(null)

  const [mode, setMode] = useState('month')
  const [monthValue, setMonthValue] = useState(() => todayKey().slice(0, 7))
  const [dayValue, setDayValue] = useState(todayKey)
  const [fromValue, setFromValue] = useState(todayKey)
  const [toValue, setToValue] = useState(todayKey)

  const period = useMemo(
    () =>
      getPeriod({
        mode,
        month: monthValue,
        day: dayValue,
        from: fromValue,
        to: toValue,
      }),
    [mode, monthValue, dayValue, fromValue, toValue]
  )
  const periodLabel = period.label
  const fileLabel = period.fileLabel

  const [deposits] = useState(() => readStorage(DEPOSIT_KEY))
  const [expenses] = useState(() => readStorage(EXPENSE_KEY))
  const [markets] = useState(() => readStorage(MARKET_KEY))

  const [receipts, setReceipts] = useState([])
  const [loadingReceipts, setLoadingReceipts] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [receiptError, setReceiptError] = useState(false)

  const [shareFiles, setShareFiles] = useState([])
  const [shareReady, setShareReady] = useState(false)

  useEffect(() => {
    let active = true

    getAllReceipts()
      .then((result) => {
        if (active) setReceipts(result)
      })
      .catch((error) => {
        console.error('Receipt loading error:', error)
        if (active) setReceiptError(true)
      })
      .finally(() => {
        if (active) setLoadingReceipts(false)
      })

    return () => {
      active = false
    }
  }, [])

  const { start, end, prevStart, prevEnd } = period

  const monthlyDeposits = useMemo(
    () => deposits.filter((item) => inRange(item.date, start, end)),
    [deposits, start, end]
  )

  const monthlyExpenses = useMemo(
    () => expenses.filter((item) => inRange(item.date, start, end)),
    [expenses, start, end]
  )

  const monthlyMarkets = useMemo(
    () => markets.filter((item) => inRange(item.date, start, end)),
    [markets, start, end]
  )

  const monthlyReceipts = receipts.filter((receipt) =>
    inRange(receipt.date, start, end)
  )

  const itemRows = useMemo(
    () =>
      buildItemRows(
        monthlyMarkets,
        markets.filter((item) => inRange(item.date, prevStart, prevEnd))
      ),
    [monthlyMarkets, markets, prevStart, prevEnd]
  )

  const dayRows = useMemo(
    () =>
      buildDayRows(monthlyDeposits, monthlyExpenses, monthlyMarkets, (market) =>
        (Array.isArray(market.buyers) ? market.buyers : market.buyer ? [market.buyer] : [])
          .map((name) => buyerLabel(name))
          .join('، ')
      ),
    [monthlyDeposits, monthlyExpenses, monthlyMarkets, buyerLabel]
  )

  const totalDeposit = monthlyDeposits.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const totalExpense = monthlyExpenses.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const totalMarket = monthlyMarkets.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  )

  const balance = totalDeposit - totalExpense - totalMarket

  const categorySummary = useMemo(() => {
    const summary = {}

    monthlyExpenses.forEach((item) => {
      const category = item.category || 'অন্যান্য'
      summary[category] =
        (summary[category] || 0) + Number(item.amount || 0)
    })

    return Object.entries(summary).sort(
      (a, b) => b[1] - a[1]
    )
  }, [monthlyExpenses])

  const residentSummary = useMemo(() => {
    const summary = {}

    monthlyDeposits.forEach((item) => {
      const key = item.residentId ?? item.name

      if (!summary[key]) {
        summary[key] = {
          name: item.name || '-',
          group: item.group || '-',
          batch: item.batch || '-',
          amount: 0,
        }
      }

      summary[key].amount += Number(item.amount || 0)
    })

    return Object.values(summary).sort(
      (a, b) => b.amount - a.amount
    )
  }, [monthlyDeposits])

  function getExcelBlob() {
    return makeExcelFile({
      t,
      tv,
      periodLabel,
      deposits: monthlyDeposits,
      expenses: monthlyExpenses,
      markets: monthlyMarkets,
      receipts: monthlyReceipts,
      categorySummary,
      residentSummary,
      itemRows,
      dayRows,
      totalDeposit,
      totalExpense,
      totalMarket,
      balance,
    })
  }

  function exportExcel() {
    try {
      const blob = getExcelBlob()

      downloadBlob(
        blob,
        `Nargis-Mess-Report-${fileLabel}.xlsx`
      )

      setStatusMessage(t('report.excelDone'))
    } catch (error) {
      console.error(error)
      setStatusMessage(t('report.excelFail'))
    }
  }

  async function exportPDF() {
    setExporting(true)
    setStatusMessage(t('report.pdfWorking'))

    try {
      const result = await makePDFFile(
        reportRef.current,
        monthlyReceipts
      )

      downloadBlob(
        result.blob,
        `Nargis-Mess-Report-${fileLabel}.pdf`
      )

      setStatusMessage(
        t('report.pdfDone', { count: result.addedReceiptCount }) +
        (result.skippedReceiptCount
          ? t('report.pdfSkipped', { count: result.skippedReceiptCount })
          : '')
      )
    } catch (error) {
      console.error(error)
      setStatusMessage(t('report.pdfFail'))
    } finally {
      setExporting(false)
    }
  }

  async function shareReports() {
    setExporting(true)
    setShareReady(false)
    setShareFiles([])
    setStatusMessage(t('report.shareWorking'))

    try {
      const pdfResult = await makePDFFile(
        reportRef.current,
        monthlyReceipts
      )

      const excelBlob = getExcelBlob()

      const files = [
        new File(
          [pdfResult.blob],
          `Nargis-Mess-Report-${fileLabel}.pdf`,
          { type: 'application/pdf' }
        ),
        new File(
          [excelBlob],
          `Nargis-Mess-Report-${fileLabel}.xlsx`,
          {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }
        ),
      ]

      setShareFiles(files)
      setShareReady(true)

      setStatusMessage(
        t('report.shareReady', { count: pdfResult.addedReceiptCount })
      )
    } catch (error) {
      console.error('Share preparation error:', error)
      setStatusMessage(t('report.shareFail'))
    } finally {
      setExporting(false)
    }
  }

  function shareFile(file) {
    if (!file) return

    if (
      !navigator.share ||
      !navigator.canShare ||
      !navigator.canShare({ files: [file] })
    ) {
      downloadBlob(file, file.name)
      setStatusMessage(t('report.fileDownloaded', { file: file.name }))
      return
    }

    try {
      const sharePromise = navigator.share({
        title: t('report.shareTitle', { month: periodLabel }),
        text: t('report.shareText', { month: periodLabel }),
        files: [file],
      })

      sharePromise
        .then(() => {
          setStatusMessage(t('report.shareDone', { file: file.name }))
        })
        .catch((error) => {
          if (error.name === 'AbortError') {
            setStatusMessage(t('report.shareCancelled'))
            return
          }

          console.error('Share error:', error)
          downloadBlob(file, file.name)
          setStatusMessage(t('report.shareFailDownloaded'))
        })
    } catch (error) {
      console.error('Share error:', error)
      downloadBlob(file, file.name)
      setStatusMessage(t('report.shareFailDownloaded'))
    }
  }

  function downloadBoth() {
    shareFiles.forEach((file) => {
      downloadBlob(file, file.name)
    })

    setStatusMessage(t('report.bothReady'))
  }

  return (
    <div className="resident-page report-page">
      <div className="resident-heading no-print">
        <div>
          <h2>{t('report.title')}</h2>
          <p>{t('report.subtitle')}</p>
        </div>

        <div className="resident-actions report-actions">
          <button type="button" onClick={exportExcel} disabled={exporting}>
            {t('report.excelBtn')}
          </button>

          <button
            type="button"
            className="primary-button"
            onClick={exportPDF}
            disabled={exporting || loadingReceipts}
          >
            {exporting ? t('report.working') : t('report.pdfBtn')}
          </button>

          <button
            type="button"
            onClick={shareReports}
            disabled={exporting || loadingReceipts}
          >
            {t('report.prepareShare')}
          </button>

          {shareReady && (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => shareFile(shareFiles[0])}
              >
                {t('report.sharePdf')}
              </button>

              <button
                type="button"
                onClick={() => shareFile(shareFiles[1])}
              >
                {t('report.shareExcel')}
              </button>

              <button
                type="button"
                onClick={downloadBoth}
              >
                {t('report.downloadBoth')}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="resident-panel report-filter-panel no-print">
        <label htmlFor="report-mode">{t('report.modeLabel')}</label>

        <select
          id="report-mode"
          value={mode}
          onChange={(event) => {
            setMode(event.target.value)
            setShareReady(false)
            setShareFiles([])
          }}
        >
          <option value="month">{t('report.modeMonth')}</option>
          <option value="day">{t('report.modeDay')}</option>
          <option value="custom">{t('report.modeCustom')}</option>
        </select>

        {mode === 'month' && (
          <input
            type="month"
            value={monthValue}
            onChange={(event) => {
              if (event.target.value) setMonthValue(event.target.value)
              setShareReady(false)
              setShareFiles([])
            }}
          />
        )}

        {mode === 'day' && (
          <input
            type="date"
            value={dayValue}
            onChange={(event) => {
              if (event.target.value) setDayValue(event.target.value)
              setShareReady(false)
              setShareFiles([])
            }}
          />
        )}

        {mode === 'custom' && (
          <>
            <label htmlFor="report-from">{t('report.fromLabel')}</label>
          <input
            id="report-from"
            type="date"
            value={fromValue}
            onChange={(event) => {
              if (event.target.value) setFromValue(event.target.value)
              setShareReady(false)
              setShareFiles([])
            }}
          />
            <label htmlFor="report-to">{t('report.toLabel')}</label>
          <input
            id="report-to"
            type="date"
            value={toValue}
            onChange={(event) => {
              if (event.target.value) setToValue(event.target.value)
              setShareReady(false)
              setShareFiles([])
            }}
          />
          </>
        )}

        {statusMessage && <p role="status">{statusMessage}</p>}

        {receiptError && <p role="alert">{t('report.receiptLoadFail')}</p>}

        {loadingReceipts && (
          <small>{t('report.loadingReceipts')}</small>
        )}
      </div>

      <div ref={reportRef} className="report-print-area">
        <div className="resident-heading">
          <div>
            <h2>Nargis Mess Management</h2>
            <p>{t('report.monthlyTitle', { month: periodLabel })}</p>
          </div>
        </div>

        <div className="resident-stats">
          <div className="resident-stat-card">
            <span>{t('report.totalDeposit')}</span>
            <h2>{formatMoney(totalDeposit)}</h2>
            <small>{t('report.recordsCount', { count: monthlyDeposits.length })}</small>
          </div>

          <div className="resident-stat-card">
            <span>{t('report.generalExpense')}</span>
            <h2>{formatMoney(totalExpense)}</h2>
            <small>{t('report.recordsCount', { count: monthlyExpenses.length })}</small>
          </div>

          <div className="resident-stat-card">
            <span>{t('report.totalMarket')}</span>
            <h2>{formatMoney(totalMarket)}</h2>
            <small>{t('report.marketCount', { count: monthlyMarkets.length })}</small>
          </div>

          <div className="resident-stat-card">
            <span>{t('report.balance')}</span>
            <h2>{formatMoney(balance)}</h2>
            <small>{t('report.balanceFormula')}</small>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('report.itemTitle')}</h3>
          <p>{t('report.itemCompare', { prev: period.prevLabel })}</p>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colItem')}</th>
                  <th>{t('report.colQty')}</th>
                  <th>{t('report.colAmount')}</th>
                  <th>{t('report.colUnitPrice')}</th>
                  <th>{t('report.colPrevQty')}</th>
                  <th>{t('report.colDiff')}</th>
                </tr>
              </thead>

              <tbody>
                {itemRows.map((row) => (
                  <tr key={`${row.name}|${row.unit}`}>
                    <td>{tv('marketItem', row.name)}</td>
                    <td>{row.status === 'gone' ? '-' : `${formatQty(row.qty)} ${tv('unit', row.unit)}`}</td>
                    <td>{row.status === 'gone' ? '-' : formatMoney(row.amount)}</td>
                    <td>{row.status === 'gone' ? '-' : formatMoney(row.unitPrice)}</td>
                    <td>{row.prevQty === null ? '-' : `${formatQty(row.prevQty)} ${tv('unit', row.unit)}`}</td>
                    <td>{diffText(row, t, tv)}</td>
                  </tr>
                ))}

                {itemRows.length === 0 && (
                  <tr>
                    <td colSpan="6">{t('report.noItems')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <small>{t('report.itemNote')}</small>
        </div>

        <div className="resident-panel">
          <h3>{t('report.dayTitle')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colDate')}</th>
                  <th>{t('report.colDeposit')}</th>
                  <th>{t('report.colSpend')}</th>
                  <th>{t('report.colDetails')}</th>
                </tr>
              </thead>

              <tbody>
                {dayRows.map((row) => (
                  <tr key={row.date}>
                    <td>{row.date}</td>
                    <td>{formatMoney(row.deposit)}</td>
                    <td>{formatMoney(row.spend)}</td>
                    <td>
                      {row.details.map((detail, index) => (
                        <div key={index}>{detailText(detail, t, tv)}</div>
                      ))}
                    </td>
                  </tr>
                ))}

                {dayRows.length === 0 && (
                  <tr>
                    <td colSpan="4">{t('report.noDays')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('report.marketDetails')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colDate')}</th>
                  <th>{t('report.colMarketDesc')}</th>
                  <th>{t('report.colShop')}</th>
                  <th>{t('report.colAmount')}</th>
                  <th>{t('report.colReceipt')}</th>
                </tr>
              </thead>

              <tbody>
                {monthlyMarkets.map((market) => {
                  const marketReceipts = monthlyReceipts.filter(
                    (receipt) => receipt.marketId === market.id
                  )

                  return (
                    <tr key={market.id}>
                      <td>{market.date}</td>
                      <td>{market.title}</td>
                      <td>{market.shop || '-'}</td>
                      <td>{formatMoney(market.amount)}</td>
                      <td>{t('report.receiptCount', { count: marketReceipts.length })}</td>
                    </tr>
                  )
                })}

                {monthlyMarkets.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      {t('report.noMarket')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p>
            {t('report.receiptsSaved', { count: monthlyReceipts.length })}
          </p>

          {monthlyReceipts.map((receipt) => (
            <div key={receipt.id}>
              📎 {receipt.name}
            </div>
          ))}
        </div>

        <div className="resident-panel">
          <h3>{t('report.categoryTitle')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colCategory')}</th>
                  <th>{t('report.colTotalExpense')}</th>
                </tr>
              </thead>

              <tbody>
                {categorySummary.map(([category, amount]) => (
                  <tr key={category}>
                    <td>{tv('category', category)}</td>
                    <td>{formatMoney(amount)}</td>
                  </tr>
                ))}

                {categorySummary.length === 0 && (
                  <tr>
                    <td colSpan="2">
                      {t('report.noExpense')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('report.residentTitle')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colResident')}</th>
                  <th>{t('report.colGroup')}</th>
                  <th>{t('report.colBatch')}</th>
                  <th>{t('report.totalDeposit')}</th>
                </tr>
              </thead>

              <tbody>
                {residentSummary.map((resident, index) => (
                  <tr key={`${resident.name}-${index}`}>
                    <td><strong>{resident.name}</strong></td>
                    <td>{tv('group', resident.group)}</td>
                    <td>{resident.batch}</td>
                    <td>{formatMoney(resident.amount)}</td>
                  </tr>
                ))}

                {residentSummary.length === 0 && (
                  <tr>
                    <td colSpan="4">{t('report.noDeposit')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('report.summaryTitle')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <tbody>
                <tr>
                  <td>{t('report.totalDeposit')}</td>
                  <td>{formatMoney(totalDeposit)}</td>
                </tr>
                <tr>
                  <td>{t('report.generalExpense')}</td>
                  <td>{formatMoney(totalExpense)}</td>
                </tr>
                <tr>
                  <td>{t('report.totalMarket')}</td>
                  <td>{formatMoney(totalMarket)}</td>
                </tr>
                <tr>
                  <td><strong>{t('report.balance')}</strong></td>
                  <td><strong>{formatMoney(balance)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>{t('report.receiptListTitle')}</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>{t('report.colDate')}</th>
                  <th>{t('report.colFileName')}</th>
                  <th>{t('report.colFileType')}</th>
                </tr>
              </thead>

              <tbody>
                {monthlyReceipts.map((receipt) => (
                  <tr key={receipt.id}>
                    <td>{receipt.date}</td>
                    <td>{receipt.name}</td>
                    <td>{receipt.type || t('report.fileFallback')}</td>
                  </tr>
                ))}

                {monthlyReceipts.length === 0 && (
                  <tr>
                    <td colSpan="3">{t('report.noReceipt')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="report-note">
          {t('report.footerNote')}
        </p>
      </div>
    </div>
  )
}

export default ReportManagement
