import { useState, useEffect } from 'react'

/** Holds a blob: URL for generated PDF bytes and revokes the previous one. */
export function usePdfUrl() {
  const [url, setUrl] = useState(null)
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return [url, (bytes) => setUrl(bytes ? URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) : null)]
}
