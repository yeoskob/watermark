import { PDFDocument } from 'pdf-lib'
import { embedImage } from '../../shared/files'

export const PAGE_DIMS = { a4: [595.28, 841.89], letter: [612, 792] }

/** One image per page. `pageSize` is 'fit' (page matches the image) or a PAGE_DIMS key. */
export async function imagesToPdf(files, pageSize) {
  const doc = await PDFDocument.create()
  for (const file of files) {
    const img = await embedImage(doc, file)

    if (pageSize === 'fit') {
      const page = doc.addPage([img.width, img.height])
      page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
    } else {
      const [pw, ph] = PAGE_DIMS[pageSize]
      const page = doc.addPage([pw, ph])
      const scale = Math.min(pw / img.width, ph / img.height)
      const w = img.width * scale
      const h = img.height * scale
      page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
    }
  }
  return doc.save()
}
