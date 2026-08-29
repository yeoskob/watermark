import { useEffect } from 'react'

/** Revoke an object URL once it is replaced or the component unmounts. */
export function useRevokeObjectUrl(url: string | null): void {
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])
}
