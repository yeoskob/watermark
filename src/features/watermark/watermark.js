import { StandardFonts, degrees } from 'pdf-lib'
import { hexToRgb } from '../../shared/color'
import { embedImage } from '../../shared/files'

export const defaultWatermark = {
  type: 'text',        // 'text' | 'image'
  text: 'CONFIDENTIAL',
  fontSize: 48,
  color: '#ff0000',
  opacity: 0.3,
  rotation: 45,
  layout: 'diagonal',  // 'diagonal' | 'center' | 'tile'
  imageScale: 0.4,     // fraction of page width
  image: null,         // File, when type === 'image'
}

/** Reject early with a readable message rather than throwing from pdf-lib. */
export function validateWatermark(wm) {
  if (wm.type === 'text' && !wm.text.trim()) return 'Enter watermark text.'
  if (wm.type === 'image' && !wm.image) return 'Choose a watermark image.'
  return null
}

const rad = (deg) => (deg * Math.PI) / 180

/** Stamp the watermark across every page of `doc`, in place. */
export async function applyWatermark(doc, wm) {
  const color = hexToRgb(wm.color)
  const opacity = Number(wm.opacity)

  let font, image, imgDims
  if (wm.type === 'text') {
    font = await doc.embedFont(StandardFonts.HelveticaBold)
  } else {
    image = await embedImage(doc, wm.image)
    imgDims = image.size()
  }

  for (const page of doc.getPages()) {
    const { width: pw, height: ph } = page.getSize()

    const wmW = wm.type === 'text' ? font.widthOfTextAtSize(wm.text, wm.fontSize) : pw * wm.imageScale
    const wmH = wm.type === 'text' ? font.heightAtSize(wm.fontSize) : (imgDims.height / imgDims.width) * wmW

    // Rotate about the watermark's own centre, then place that centre at (cx, cy).
    const drawOne = (cx, cy) => {
      const a = rad(wm.rotation)
      const dx = wmW / 2
      const dy = wmH / 2
      const x = cx - (dx * Math.cos(a) - dy * Math.sin(a))
      const y = cy - (dx * Math.sin(a) + dy * Math.cos(a))
      const common = { x, y, opacity, rotate: degrees(wm.rotation) }
      if (wm.type === 'text') page.drawText(wm.text, { ...common, size: wm.fontSize, font, color })
      else page.drawImage(image, { ...common, width: wmW, height: wmH })
    }

    if (wm.layout === 'tile') {
      const step = Math.max(wmW, wmH) * 1.6
      for (let y = step / 2; y < ph + step; y += step) {
        for (let x = step / 2; x < pw + step; x += step) drawOne(x, y)
      }
    } else {
      drawOne(pw / 2, ph / 2)
    }
  }
}
