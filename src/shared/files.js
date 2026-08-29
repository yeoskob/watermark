export const isPdf = (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')

export const isImage = (f) => f.type === 'image/png' || f.type === 'image/jpeg' || /\.(png|jpe?g)$/i.test(f.name)

export const isPng = (f) => f.type === 'image/png' || f.name.toLowerCase().endsWith('.png')

/** Embed a PNG or JPG into a pdf-lib document, picking the right decoder. */
export async function embedImage(doc, file) {
  const bytes = await file.arrayBuffer()
  return isPng(file) ? doc.embedPng(bytes) : doc.embedJpg(bytes)
}

/** Split a FileList into the ones we accept and a flag for whether any were dropped. */
export function partition(fileList, accept) {
  const incoming = Array.from(fileList || [])
  const valid = incoming.filter(accept)
  return { valid, skipped: incoming.length - valid.length }
}

export const withId = (file) => ({ id: crypto.randomUUID(), file })
