import { PDFDocument, StandardFonts, degrees, BlendMode } from 'pdf-lib'
import { hexToRgb } from '../../shared/color.js' // .js: this module also runs under plain node in the test

/**
 * Stamp annotations onto a PDF, then apply page rotations and deletions.
 *
 * annotations: [{ page, type: 'pen'|'highlight'|'text', color, opacity, ... }]
 *   pen       -> { points: [[x,y], ...], width }
 *   highlight -> { x, y, w, h }          (bottom-left origin, PDF points)
 *   text      -> { x, y, text, size }    (x,y = baseline start)
 * rotations: { [pageIndex]: 0|90|180|270 }  extra rotation added to the page
 * deleted:   [pageIndex, ...]
 *
 * Indices always refer to the ORIGINAL document, so deletions happen last.
 */
export async function applyEdits(bytes, { annotations = [], rotations = {}, deleted = [] } = {}) {
  const doc = await PDFDocument.load(bytes)
  const pages = doc.getPages()
  let font

  for (const a of annotations) {
    const page = pages[a.page]
    if (!page) continue
    const color = hexToRgb(a.color)
    const opacity = a.opacity ?? 1

    if (a.type === 'pen') {
      for (let i = 1; i < a.points.length; i++) {
        const [x1, y1] = a.points[i - 1]
        const [x2, y2] = a.points[i]
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: a.width,
          color,
          opacity,
          lineCap: 1, // round
        })
      }
    } else if (a.type === 'highlight') {
      page.drawRectangle({
        x: a.x, y: a.y, width: a.w, height: a.h,
        color, opacity, blendMode: BlendMode.Multiply,
      })
    } else if (a.type === 'text') {
      font ||= await doc.embedFont(StandardFonts.Helvetica)
      page.drawText(a.text, { x: a.x, y: a.y, size: a.size, font, color, opacity })
    }
  }

  for (const [i, deg] of Object.entries(rotations)) {
    const page = pages[i]
    if (!page || !deg) continue
    page.setRotation(degrees((page.getRotation().angle + Number(deg)) % 360))
  }

  for (const i of [...deleted].sort((a, b) => b - a)) doc.removePage(i)

  if (doc.getPageCount() === 0) throw new Error('You deleted every page.')
  return doc.save()
}
