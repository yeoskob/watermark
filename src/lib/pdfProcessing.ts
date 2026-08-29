import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import type { PDFImage, PDFFont, PDFPage } from 'pdf-lib'

import type { PageSize, QueuedFile, WatermarkConfig } from '../features/pdf-editor/editorReducer'
import { readFileAsArrayBuffer } from './files'

type RgbColor = Readonly<{ r: number; g: number; b: number }>

const PAGE_DIMENSIONS = {
  a4: [595.28, 841.89],
  letter: [612, 792],
} as const

function hexToRgb(hex: string): RgbColor {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!match) return { r: 0, g: 0, b: 0 }

  return {
    r: Number.parseInt(match[1], 16) / 255,
    g: Number.parseInt(match[2], 16) / 255,
    b: Number.parseInt(match[3], 16) / 255,
  }
}

function isPng(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type === 'image/png' || /\.png$/i.test(file.name)
}

function radians(degreesValue: number): number {
  return (degreesValue * Math.PI) / 180
}

/** A watermark is active only when the editor's toggle is on. */
export function hasActiveWatermark(watermark: WatermarkConfig): boolean {
  return watermark.enabled
}

/**
 * Returns a UI-ready validation message, or null when watermark work can start.
 * Keeping this separate from processing lets the component report validation
 * failures without creating an unnecessary PDF job.
 */
export function validateWatermark(watermark: WatermarkConfig): string | null {
  if (!hasActiveWatermark(watermark)) return null

  if (watermark.type === 'text' && !watermark.text.trim()) {
    return 'Enter watermark text.'
  }

  if (watermark.type === 'image' && !watermark.imageFile) {
    return 'Choose a watermark image.'
  }

  return null
}

async function applyWatermark(pdf: PDFDocument, watermark: WatermarkConfig): Promise<void> {
  let font: PDFFont | null = null
  let image: PDFImage | null = null
  let imageDimensions: Readonly<{ width: number; height: number }> | null = null

  if (watermark.type === 'text') {
    font = await pdf.embedFont(StandardFonts.HelveticaBold)
  } else if (watermark.imageFile) {
    const bytes = await readFileAsArrayBuffer(watermark.imageFile)
    image = isPng(watermark.imageFile) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
    imageDimensions = image.size()
  }

  // validateWatermark should have prevented this. Keeping the guard makes this
  // helper safe if it is reused independently in the future.
  if ((watermark.type === 'text' && !font) || (watermark.type === 'image' && (!image || !imageDimensions))) {
    throw new Error('Watermark configuration is incomplete.')
  }

  const color = hexToRgb(watermark.color)
  const angle = watermark.rotation
  const angleRadians = radians(angle)

  for (const page of pdf.getPages()) {
    drawWatermarkOnPage(page, watermark, {
      font,
      image,
      imageDimensions,
      color,
      angle,
      angleRadians,
    })
  }
}

interface DrawResources {
  readonly font: PDFFont | null
  readonly image: PDFImage | null
  readonly imageDimensions: Readonly<{ width: number; height: number }> | null
  readonly color: RgbColor
  readonly angle: number
  readonly angleRadians: number
}

function drawWatermarkOnPage(
  page: PDFPage,
  watermark: WatermarkConfig,
  resources: DrawResources,
): void {
  const { width: pageWidth, height: pageHeight } = page.getSize()
  const { font, image, imageDimensions, color, angle, angleRadians } = resources

  let watermarkWidth: number
  let watermarkHeight: number

  if (watermark.type === 'text') {
    if (!font) throw new Error('Watermark font was not loaded.')
    watermarkWidth = font.widthOfTextAtSize(watermark.text, watermark.fontSize)
    watermarkHeight = font.heightAtSize(watermark.fontSize)
  } else {
    if (!imageDimensions) throw new Error('Watermark image was not loaded.')
    watermarkWidth = pageWidth * watermark.imageScale
    watermarkHeight = (imageDimensions.height / imageDimensions.width) * watermarkWidth
  }

  const drawOne = (centerX: number, centerY: number): void => {
    // pdf-lib rotates around the item origin. Move that origin so the watermark
    // remains visually centred at the requested point after rotation.
    const halfWidth = watermarkWidth / 2
    const halfHeight = watermarkHeight / 2
    const x = centerX - (halfWidth * Math.cos(angleRadians) - halfHeight * Math.sin(angleRadians))
    const y = centerY - (halfWidth * Math.sin(angleRadians) + halfHeight * Math.cos(angleRadians))

    if (watermark.type === 'text') {
      if (!font) throw new Error('Watermark font was not loaded.')
      page.drawText(watermark.text, {
        x,
        y,
        size: watermark.fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity: watermark.opacity,
        rotate: degrees(angle),
      })
      return
    }

    if (!image) throw new Error('Watermark image was not loaded.')
    page.drawImage(image, {
      x,
      y,
      width: watermarkWidth,
      height: watermarkHeight,
      opacity: watermark.opacity,
      rotate: degrees(angle),
    })
  }

  if (watermark.layout === 'tile') {
    // The original app used the larger watermark dimension as the tile basis.
    // Clamp the basis to avoid a non-advancing loop from malformed manual input.
    const step = Math.max(watermarkWidth, watermarkHeight, 1) * 1.6
    for (let y = step / 2; y < pageHeight + step; y += step) {
      for (let x = step / 2; x < pageWidth + step; x += step) {
        drawOne(x, y)
      }
    }
    return
  }

  // Both "diagonal" and "center" were single, centred watermarks in the
  // original UI; their rotation setting creates the diagonal appearance.
  drawOne(pageWidth / 2, pageHeight / 2)
}

/** Merges queue files in their displayed order and optionally watermarks every page. */
export async function mergePdfs(
  files: readonly QueuedFile[],
  watermark: WatermarkConfig,
): Promise<Uint8Array> {
  const merged = await PDFDocument.create()

  for (const { file } of files) {
    const bytes = await readFileAsArrayBuffer(file)
    const source = await PDFDocument.load(bytes)
    const pages = await merged.copyPages(source, source.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
  }

  if (hasActiveWatermark(watermark)) {
    const validationError = validateWatermark(watermark)
    if (validationError) throw new Error(validationError)
    await applyWatermark(merged, watermark)
  }

  return merged.save()
}

/** Converts every queued PNG/JPG into a PDF page, retaining queue order. */
export async function convertImagesToPdf(
  images: readonly QueuedFile[],
  pageSize: PageSize,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()

  for (const { file } of images) {
    const bytes = await readFileAsArrayBuffer(file)
    const image = isPng(file) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)

    if (pageSize === 'fit') {
      const page = pdf.addPage([image.width, image.height])
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
      continue
    }

    const [pageWidth, pageHeight] = PAGE_DIMENSIONS[pageSize]
    const page = pdf.addPage([pageWidth, pageHeight])
    const scale = Math.min(pageWidth / image.width, pageHeight / image.height)
    const width = image.width * scale
    const height = image.height * scale
    page.drawImage(image, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    })
  }

  return pdf.save()
}
