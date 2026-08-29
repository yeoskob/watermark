import { PDFDocument } from 'pdf-lib'

/** Concatenate PDFs, in the order given, into one new document. */
export async function mergePdfs(files) {
  const out = await PDFDocument.create()
  for (const file of files) {
    const src = await PDFDocument.load(await file.arrayBuffer())
    const pages = await out.copyPages(src, src.getPageIndices())
    pages.forEach((p) => out.addPage(p))
  }
  return out
}
