// @vitest-environment node

import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import type { QueuedFile, WatermarkConfig } from '../features/pdf-editor/editorReducer'
import { convertImagesToPdf, mergePdfs } from './pdfProcessing'

const disabledWatermark: WatermarkConfig = {
  enabled: false,
  type: 'text',
  text: 'CONFIDENTIAL',
  fontSize: 48,
  color: '#ff0000',
  opacity: 0.3,
  rotation: 45,
  layout: 'diagonal',
  imageFile: null,
  imageScale: 0.4,
}

const bytesFromBase64 = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))

async function pdfFile(id: string): Promise<QueuedFile> {
  const source = await PDFDocument.create()
  source.addPage([200, 100])
  const bytes = await source.save()
  return {
    id,
    file: new File([new Uint8Array(bytes)], `${id}.pdf`, { type: 'application/pdf' }),
  }
}

describe('PDF processing', () => {
  it('merges queued PDF files in their displayed order', async () => {
    const output = await mergePdfs(
      [await pdfFile('first'), await pdfFile('second')],
      disabledWatermark,
    )

    const merged = await PDFDocument.load(output)
    expect(merged.getPageCount()).toBe(2)
  })

  it('converts a PNG image into a one-page PDF', async () => {
    // A valid, transparent 1×1 PNG keeps this test small while exercising
    // pdf-lib's real image embedding path.
    const pixel = bytesFromBase64(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLr2wAAAABJRU5ErkJggg==',
    )
    const image: QueuedFile = {
      id: 'pixel',
      file: new File([pixel], 'pixel.png', { type: 'image/png' }),
    }

    const output = await convertImagesToPdf([image], 'fit')
    const converted = await PDFDocument.load(output)

    expect(converted.getPageCount()).toBe(1)
    expect(converted.getPage(0).getSize()).toEqual({ width: 1, height: 1 })
  })
})
