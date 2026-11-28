import html2canvas from 'html2canvas'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

// Turns one report "sheet" element into an A4 PDF with page numbers.
// Pages end only before a table row / box (never in the middle of a row).
// (The big Report page has its own copy of this; this one is for the Collection report.)
const A4_WIDTH = 595.28
const A4_HEIGHT = 841.89
const RENDER_WIDTH = 794
const MARGIN_TOP = 16
const MARGIN_BOTTOM = 30

function measureBreakPoints(sheet) {
  const base = sheet.getBoundingClientRect().top
  const topOf = (node) => node.getBoundingClientRect().top - base
  const points = []
  sheet.querySelectorAll('.sheet-summary, .report-note').forEach((node) => points.push(topOf(node)))
  sheet.querySelectorAll('.resident-panel').forEach((panel) => {
    points.push(topOf(panel))
    panel.querySelectorAll('tbody tr').forEach((row, index) => {
      if (index > 0) points.push(topOf(row))
    })
  })
  return points.filter((point) => point > 0).sort((a, b) => a - b)
}

export async function makeSheetPdf(element) {
  if (!element) throw new Error('Report element not found')

  const breakPoints = []
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: RENDER_WIDTH,
    onclone: (doc, cloned) => {
      cloned.classList.add('pdf-mode')
      cloned.style.width = `${RENDER_WIDTH}px`
      cloned.style.maxWidth = 'none'
      breakPoints.push(...measureBreakPoints(cloned))
    },
  })

  const ratio = canvas.width / RENDER_WIDTH
  const totalCss = canvas.height / ratio
  const pageCss = (A4_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM) * (RENDER_WIDTH / A4_WIDTH)

  const pdf = await PDFDocument.create()
  const pages = []
  let startCss = 0

  while (startCss < totalCss - 1) {
    let endCss = totalCss - startCss <= pageCss + 60 ? totalCss : Math.min(startCss + pageCss, totalCss)
    if (startCss + pageCss < totalCss && totalCss - startCss > pageCss + 60) {
      const fitting = breakPoints.filter((p) => p > startCss + 40 && p <= startCss + pageCss)
      if (fitting.length > 0) endCss = fitting[fitting.length - 1]
    }

    const sourceY = Math.round(startCss * ratio)
    const sliceHeight = Math.max(1, Math.round(endCss * ratio) - sourceY)
    const pageCanvas = document.createElement('canvas')
    pageCanvas.width = canvas.width
    pageCanvas.height = sliceHeight
    pageCanvas.getContext('2d').drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight)

    const bytes = await new Promise((resolve, reject) => {
      pageCanvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error('Report image conversion failed'))
          return
        }
        resolve(await blob.arrayBuffer())
      }, 'image/png')
    })

    const image = await pdf.embedPng(bytes)
    const page = pdf.addPage([A4_WIDTH, A4_HEIGHT])
    const imageHeight = sliceHeight * (A4_WIDTH / canvas.width)
    page.drawImage(image, {
      x: 0,
      y: A4_HEIGHT - MARGIN_TOP - imageHeight,
      width: A4_WIDTH,
      height: imageHeight,
    })
    pages.push(page)
    startCss = endCss
  }

  const font = await pdf.embedFont(StandardFonts.Helvetica)
  pages.forEach((page, index) => {
    page.drawText(`${index + 1} / ${pages.length}`, {
      x: A4_WIDTH / 2 - 14,
      y: 10,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
    })
  })

  const bytes = await pdf.save()
  return new Blob([bytes], { type: 'application/pdf' })
}
