import type { QueuedFile } from '../features/pdf-editor/editorReducer'

/** Returns whether a file can be added to the PDF merge queue. */
export function isPdf(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/** Returns whether a file can be converted to a PDF page. */
export function isImage(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type === 'image/png' || file.type === 'image/jpeg' || /\.(png|jpe?g)$/i.test(file.name)
}

/**
 * Create an ID without coupling queue state to a component. randomUUID is
 * available in supported browsers; the fallback keeps the UI usable in older
 * browser and test environments.
 */
export function createId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }

  return `file-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Converts a FileList (or an array of files) into reducer-friendly queue items. */
export function createQueuedFiles(
  files: Iterable<File> | ArrayLike<File> | null | undefined,
): QueuedFile[] {
  if (!files) return []

  return Array.from(files as ArrayLike<File>, (file) => ({
    id: createId(),
    file,
  }))
}

/** Normalizes unknown thrown values into a useful UI-safe error message. */
export function errorMessage(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error.trim()) return error
  if (typeof error === 'number' || typeof error === 'boolean' || typeof error === 'bigint') {
    return String(error)
  }

  return fallback
}

/** Reads a browser File as bytes for pdf-lib. */
export function readFileAsArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  return file.arrayBuffer()
}
