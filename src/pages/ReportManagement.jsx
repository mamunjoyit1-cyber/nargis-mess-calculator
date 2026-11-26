
import { useEffect, useMemo, useRef, useState } from 'react'
import { getAllReceipts } from '../services/receiptStorage.js'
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
  selectedMonth,
  deposits,
  expenses,
  markets,
  receipts,
  categorySummary,
  residentSummary,
  totalDeposit,
  totalExpense,
  totalMarket,
  balance,
}) {
  const workbook = XLSX.utils.book_new()

  const summarySheet = [
    ['Nargis Mess Management Report'],
    ['রিপোর্টের মাস', selectedMonth],
    [],
    ['হিসাবের বিবরণ', 'টাকার পরিমাণ'],
    ['মোট জমা', totalDeposit],
    ['সাধারণ খরচ', totalExpense],
    ['মোট বাজার', totalMarket],
    ['অবশিষ্ট ব্যালেন্স', balance],
    [],
    ['মোট জমার রেকর্ড', deposits.length],
    ['সাধারণ খরচের রেকর্ড', expenses.length],
    ['বাজারের রেকর্ড', markets.length],
    ['সংরক্ষিত রসিদ', receipts.length],
  ]

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(summarySheet),
    'সারাংশ'
  )

  const depositRows = deposits.map((item) => ({
    Resident: item.name || '',
    Group: item.group || '',
    Batch: item.batch || '',
    Date: item.date || '',
    Amount: Number(item.amount || 0),
    Note: item.note || '',
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(depositRows),
    'জমার হিসাব'
  )

  const expenseRows = expenses.map((item) => ({
    Title: item.title || '',
    Category: item.category || '',
    Date: item.date || '',
    Amount: Number(item.amount || 0),
    Note: item.note || '',
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(expenseRows),
    'সাধারণ খরচ'
  )

  const marketRows = markets.map((item) => ({
    Date: item.date || '',
    Description: item.title || '',
    Shop: item.shop || '',
    Amount: Number(item.amount || 0),
    Note: item.note || '',
    ReceiptCount: receipts.filter(
      (receipt) => receipt.marketId === item.id
    ).length,
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(marketRows),
    'বাজারের হিসাব'
  )

  const receiptRows = receipts.map((item) => ({
    Date: item.date || '',
    FileName: item.name || '',
    FileType: item.type || '',
    MarketID: item.marketId || '',
    FileSizeKB: Math.round(Number(item.size || 0) / 1024),
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(receiptRows),
    'রসিদের তালিকা'
  )

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([
      ['Category', 'Total Amount'],
      ...categorySummary,
    ]),
    'খরচের বিভাগ'
  )

  const residentRows = residentSummary.map((item) => ({
    Resident: item.name,
    Group: item.group,
    Batch: item.batch,
    TotalDeposit: item.amount,
  }))

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(residentRows),
    'Resident অনুযায়ী জমা'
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

function ReportManagement() {
  const reportRef = useRef(null)

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toLocaleDateString('en-CA').slice(0, 7)
  )

  const [deposits] = useState(() => readStorage(DEPOSIT_KEY))
  const [expenses] = useState(() => readStorage(EXPENSE_KEY))
  const [markets] = useState(() => readStorage(MARKET_KEY))

  const [receipts, setReceipts] = useState([])
  const [loadingReceipts, setLoadingReceipts] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')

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
        if (active) setStatusMessage('রসিদ লোড করা যায়নি।')
      })
      .finally(() => {
        if (active) setLoadingReceipts(false)
      })

    return () => {
      active = false
    }
  }, [])

  const monthlyDeposits = useMemo(
    () => deposits.filter((item) => item.date?.startsWith(selectedMonth)),
    [deposits, selectedMonth]
  )

  const monthlyExpenses = useMemo(
    () => expenses.filter((item) => item.date?.startsWith(selectedMonth)),
    [expenses, selectedMonth]
  )

  const monthlyMarkets = useMemo(
    () => markets.filter((item) => item.date?.startsWith(selectedMonth)),
    [markets, selectedMonth]
  )

  const monthlyReceipts = receipts.filter(
    (receipt) => receipt.date?.startsWith(selectedMonth)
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
      selectedMonth,
      deposits: monthlyDeposits,
      expenses: monthlyExpenses,
      markets: monthlyMarkets,
      receipts: monthlyReceipts,
      categorySummary,
      residentSummary,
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
        `Nargis-Mess-Report-${selectedMonth}.xlsx`
      )

      setStatusMessage('Excel রিপোর্ট তৈরি হয়েছে।')
    } catch (error) {
      console.error(error)
      setStatusMessage('Excel রিপোর্ট তৈরি করা যায়নি।')
    }
  }

  async function exportPDF() {
    setExporting(true)
    setStatusMessage('PDF তৈরি হচ্ছে। একটু অপেক্ষা করো...')

    try {
      const result = await makePDFFile(
        reportRef.current,
        monthlyReceipts
      )

      downloadBlob(
        result.blob,
        `Nargis-Mess-Report-${selectedMonth}.pdf`
      )

      setStatusMessage(
        `PDF তৈরি হয়েছে। ${result.addedReceiptCount}টি রসিদ পৃষ্ঠা যুক্ত হয়েছে।` +
        (result.skippedReceiptCount
          ? ` ${result.skippedReceiptCount}টি রসিদ যুক্ত করা যায়নি।`
          : '')
      )
    } catch (error) {
      console.error(error)
      setStatusMessage('PDF তৈরি করা যায়নি। আবার চেষ্টা করো।')
    } finally {
      setExporting(false)
    }
  }

  async function shareReports() {
    setExporting(true)
    setShareReady(false)
    setShareFiles([])
    setStatusMessage('PDF ও Excel তৈরি হচ্ছে...')

    try {
      const pdfResult = await makePDFFile(
        reportRef.current,
        monthlyReceipts
      )

      const excelBlob = getExcelBlob()

      const files = [
        new File(
          [pdfResult.blob],
          `Nargis-Mess-Report-${selectedMonth}.pdf`,
          { type: 'application/pdf' }
        ),
        new File(
          [excelBlob],
          `Nargis-Mess-Report-${selectedMonth}.xlsx`,
          {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }
        ),
      ]

      setShareFiles(files)
      setShareReady(true)

      setStatusMessage(
        `রিপোর্ট প্রস্তুত। PDF-এ ${pdfResult.addedReceiptCount}টি রসিদ পৃষ্ঠা যুক্ত হয়েছে। এখন আলাদা Share বাটন চাপো।`
      )
    } catch (error) {
      console.error('Share preparation error:', error)
      setStatusMessage('রিপোর্ট প্রস্তুত করা যায়নি।')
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
      setStatusMessage(`${file.name} ডাউনলোড হয়েছে।`)
      return
    }

    try {
      const sharePromise = navigator.share({
        title: `Nargis Mess Report ${selectedMonth}`,
        text: `Nargis Mess-এর ${selectedMonth} মাসের রিপোর্ট`,
        files: [file],
      })

      sharePromise
        .then(() => {
          setStatusMessage(`${file.name} Share সম্পন্ন হয়েছে।`)
        })
        .catch((error) => {
          if (error.name === 'AbortError') {
            setStatusMessage('Share বাতিল করা হয়েছে।')
            return
          }

          console.error('Share error:', error)
          downloadBlob(file, file.name)
          setStatusMessage('Share করা যায়নি। ফাইলটি ডাউনলোড হয়েছে।')
        })
    } catch (error) {
      console.error('Share error:', error)
      downloadBlob(file, file.name)
      setStatusMessage('Share করা যায়নি। ফাইলটি ডাউনলোড হয়েছে।')
    }
  }

  function downloadBoth() {
    shareFiles.forEach((file) => {
      downloadBlob(file, file.name)
    })

    setStatusMessage('PDF ও Excel ডাউনলোডের জন্য প্রস্তুত হয়েছে।')
  }

  return (
    <div className="resident-page report-page">
      <div className="resident-heading no-print">
        <div>
          <h2>রিপোর্ট ম্যানেজমেন্ট</h2>
          <p>মাসিক জমা, খরচ, বাজার ও রসিদের বিস্তারিত হিসাব</p>
        </div>

        <div className="resident-actions report-actions">
          <button type="button" onClick={exportExcel} disabled={exporting}>
            ↓ Excel Export
          </button>

          <button
            type="button"
            className="primary-button"
            onClick={exportPDF}
            disabled={exporting || loadingReceipts}
          >
            {exporting ? 'তৈরি হচ্ছে...' : 'PDF তৈরি করুন'}
          </button>

          <button
            type="button"
            onClick={shareReports}
            disabled={exporting || loadingReceipts}
          >
            ↗ Prepare Share
          </button>

          {shareReady && (
            <>
              <button
                type="button"
                className="primary-button"
                onClick={() => shareFile(shareFiles[0])}
              >
                Share PDF ↗
              </button>

              <button
                type="button"
                onClick={() => shareFile(shareFiles[1])}
              >
                Share Excel ↗
              </button>

              <button
                type="button"
                onClick={downloadBoth}
              >
                ↓ Download Both
              </button>
            </>
          )}
        </div>
      </div>

      <div className="resident-panel report-filter-panel no-print">
        <label htmlFor="report-month">রিপোর্টের মাস নির্বাচন করুন</label>

        <input
          id="report-month"
          type="month"
          value={selectedMonth}
          onChange={(event) => {
            setSelectedMonth(event.target.value)
            setShareReady(false)
            setShareFiles([])
          }}
        />

        {statusMessage && <p role="status">{statusMessage}</p>}

        {loadingReceipts && (
          <small>রসিদের তথ্য লোড হচ্ছে...</small>
        )}
      </div>

      <div ref={reportRef} className="report-print-area">
        <div className="resident-heading">
          <div>
            <h2>Nargis Mess Management</h2>
            <p>মাসিক আর্থিক রিপোর্ট: {selectedMonth}</p>
          </div>
        </div>

        <div className="resident-stats">
          <div className="resident-stat-card">
            <span>মোট জমা</span>
            <h2>{formatMoney(totalDeposit)}</h2>
            <small>{monthlyDeposits.length}টি রেকর্ড</small>
          </div>

          <div className="resident-stat-card">
            <span>সাধারণ খরচ</span>
            <h2>{formatMoney(totalExpense)}</h2>
            <small>{monthlyExpenses.length}টি রেকর্ড</small>
          </div>

          <div className="resident-stat-card">
            <span>মোট বাজার</span>
            <h2>{formatMoney(totalMarket)}</h2>
            <small>{monthlyMarkets.length}টি বাজারের হিসাব</small>
          </div>

          <div className="resident-stat-card">
            <span>অবশিষ্ট ব্যালেন্স</span>
            <h2>{formatMoney(balance)}</h2>
            <small>জমা - সাধারণ খরচ - বাজার</small>
          </div>
        </div>

        <div className="resident-panel">
          <h3>মাসিক বাজারের বিস্তারিত</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>বাজারের বিবরণ</th>
                  <th>দোকান</th>
                  <th>টাকা</th>
                  <th>রসিদ</th>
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
                      <td>{marketReceipts.length}টি</td>
                    </tr>
                  )
                })}

                {monthlyMarkets.length === 0 && (
                  <tr>
                    <td colSpan="5">
                      এই মাসে কোনো বাজারের হিসাব নেই।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p>
            এই মাসে মোট {monthlyReceipts.length}টি রসিদ সংরক্ষিত আছে।
          </p>

          {monthlyReceipts.map((receipt) => (
            <div key={receipt.id}>
              📎 {receipt.name}
            </div>
          ))}
        </div>

        <div className="resident-panel">
          <h3>Category অনুযায়ী সাধারণ খরচ</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>মোট খরচ</th>
                </tr>
              </thead>

              <tbody>
                {categorySummary.map(([category, amount]) => (
                  <tr key={category}>
                    <td>{category}</td>
                    <td>{formatMoney(amount)}</td>
                  </tr>
                ))}

                {categorySummary.length === 0 && (
                  <tr>
                    <td colSpan="2">
                      এই মাসে কোনো সাধারণ খরচ নেই।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>Resident অনুযায়ী জমা</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Resident</th>
                  <th>Group</th>
                  <th>Batch</th>
                  <th>মোট জমা</th>
                </tr>
              </thead>

              <tbody>
                {residentSummary.map((resident, index) => (
                  <tr key={`${resident.name}-${index}`}>
                    <td><strong>{resident.name}</strong></td>
                    <td>{resident.group}</td>
                    <td>{resident.batch}</td>
                    <td>{formatMoney(resident.amount)}</td>
                  </tr>
                ))}

                {residentSummary.length === 0 && (
                  <tr>
                    <td colSpan="4">এই মাসে কোনো জমা নেই।</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>মাসিক হিসাবের সারাংশ</h3>

          <div className="table-wrap">
            <table className="history-table">
              <tbody>
                <tr>
                  <td>মোট জমা</td>
                  <td>{formatMoney(totalDeposit)}</td>
                </tr>
                <tr>
                  <td>সাধারণ খরচ</td>
                  <td>{formatMoney(totalExpense)}</td>
                </tr>
                <tr>
                  <td>মোট বাজার</td>
                  <td>{formatMoney(totalMarket)}</td>
                </tr>
                <tr>
                  <td><strong>অবশিষ্ট ব্যালেন্স</strong></td>
                  <td><strong>{formatMoney(balance)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="resident-panel">
          <h3>রসিদের তালিকা</h3>

          <div className="table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>ফাইলের নাম</th>
                  <th>ফাইলের ধরন</th>
                </tr>
              </thead>

              <tbody>
                {monthlyReceipts.map((receipt) => (
                  <tr key={receipt.id}>
                    <td>{receipt.date}</td>
                    <td>{receipt.name}</td>
                    <td>{receipt.type || 'ফাইল'}</td>
                  </tr>
                ))}

                {monthlyReceipts.length === 0 && (
                  <tr>
                    <td colSpan="3">এই মাসে কোনো রসিদ নেই।</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="report-note">
          এই রিপোর্ট Nargis Mess Management System-এর সংরক্ষিত তথ্য থেকে তৈরি।
        </p>
      </div>
    </div>
  )
}

export default ReportManagement
