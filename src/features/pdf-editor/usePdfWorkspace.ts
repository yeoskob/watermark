import { useCallback, useEffect, useReducer, useRef } from 'react'

import { useRevokeObjectUrl } from '../../hooks/useRevokeObjectUrl'
import {
  createId,
  createQueuedFiles,
  errorMessage,
  isImage,
  isPdf,
} from '../../lib/files'
import {
  convertImagesToPdf,
  mergePdfs,
  validateWatermark,
} from '../../lib/pdfProcessing'

import {
  createInitialEditorState,
  editorReducer,
  type PageSize,
  type WatermarkConfig,
} from './editorReducer'

const pdfBlob = (bytes: Uint8Array): Blob => {
  // Copying makes a browser-owned BlobPart and keeps the reducer's byte array
  // isolated from any later mutation.
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
}

const resultUrlFor = (bytes: Uint8Array): string => URL.createObjectURL(pdfBlob(bytes))

/**
 * Application commands for the PDF workspace.
 *
 * The reducer owns state transitions, this hook owns browser/PDF side effects,
 * and presentation components receive only the commands they need.
 */
export function usePdfWorkspace() {
  const [state, dispatch] = useReducer(editorReducer, undefined, createInitialEditorState)
  const activeMergeRequest = useRef<string | null>(null)
  const activeConversionRequest = useRef<string | null>(null)

  useRevokeObjectUrl(state.processing.resultUrl)
  useRevokeObjectUrl(state.converter.resultUrl)

  // A result produced after unmount must be treated as stale so its temporary
  // object URL is immediately revoked instead of leaking browser memory.
  useEffect(() => {
    return () => {
      activeMergeRequest.current = null
      activeConversionRequest.current = null
    }
  }, [])

  const invalidateMergeRequest = () => {
    activeMergeRequest.current = null
  }

  const invalidateConversionRequest = () => {
    activeConversionRequest.current = null
  }

  const addPdfFiles = useCallback((files: readonly File[]) => {
    const valid = files.filter(isPdf)
    invalidateMergeRequest()

    if (valid.length === 0) {
      dispatch({ type: 'processing/validationFailed', error: 'Please choose one or more PDF files.' })
      return
    }

    dispatch({ type: 'queue/added', items: createQueuedFiles(valid) })
    if (valid.length < files.length) {
      dispatch({ type: 'processing/validationFailed', error: 'Some files were skipped (not PDFs).' })
    }
  }, [])

  const removePdfFile = useCallback((id: string) => {
    invalidateMergeRequest()
    dispatch({ type: 'queue/removed', id })
  }, [])

  const movePdfFile = useCallback((index: number, direction: -1 | 1) => {
    invalidateMergeRequest()
    dispatch({ type: 'queue/moved', fromIndex: index, toIndex: index + direction })
  }, [])

  const clearPdfFiles = useCallback(() => {
    invalidateMergeRequest()
    dispatch({ type: 'queue/cleared' })
  }, [])

  const changeWatermark = useCallback((changes: Partial<WatermarkConfig>) => {
    invalidateMergeRequest()
    dispatch({ type: 'watermark/changed', changes })
  }, [])

  const setPdfDragging = useCallback((isDragging: boolean) => {
    dispatch({ type: 'drag/changed', zone: 'pdfQueue', isDragging })
  }, [])

  const setConverterDragging = useCallback((isDragging: boolean) => {
    dispatch({ type: 'drag/changed', zone: 'converter', isDragging })
  }, [])

  const generateMergedPdf = useCallback(async () => {
    if (state.pdfQueue.length === 0) {
      dispatch({ type: 'processing/validationFailed', error: 'Upload at least one PDF first.' })
      return
    }

    const validationError = validateWatermark(state.watermark)
    if (validationError) {
      dispatch({ type: 'processing/validationFailed', error: validationError })
      return
    }

    const requestId = createId()
    activeMergeRequest.current = requestId
    dispatch({ type: 'processing/started', requestId })

    try {
      const bytes = await mergePdfs(state.pdfQueue, state.watermark)
      const url = resultUrlFor(bytes)

      if (activeMergeRequest.current !== requestId) {
        URL.revokeObjectURL(url)
        return
      }

      activeMergeRequest.current = null
      dispatch({ type: 'processing/succeeded', requestId, resultUrl: url })
    } catch (error) {
      if (activeMergeRequest.current !== requestId) return
      activeMergeRequest.current = null
      dispatch({
        type: 'processing/failed',
        requestId,
        error: `Could not process the PDFs: ${errorMessage(error)}`,
      })
    }
  }, [state.pdfQueue, state.watermark])

  const addConvertImages = useCallback((files: readonly File[]) => {
    const valid = files.filter(isImage)
    invalidateConversionRequest()

    if (valid.length === 0) {
      dispatch({ type: 'converter/validationFailed', error: 'Please choose PNG or JPG images.' })
      return
    }

    dispatch({ type: 'converter/imagesAdded', items: createQueuedFiles(valid) })
    if (valid.length < files.length) {
      dispatch({ type: 'converter/validationFailed', error: 'Some files were skipped (not images).' })
    }
  }, [])

  const removeConvertImage = useCallback((id: string) => {
    invalidateConversionRequest()
    dispatch({ type: 'converter/imageRemoved', id })
  }, [])

  const clearConvertImages = useCallback(() => {
    invalidateConversionRequest()
    dispatch({ type: 'converter/imagesCleared' })
  }, [])

  const changePageSize = useCallback((pageSize: PageSize) => {
    invalidateConversionRequest()
    dispatch({ type: 'converter/pageSizeChanged', pageSize })
  }, [])

  const convertImages = useCallback(async () => {
    if (state.converter.imageQueue.length === 0) {
      dispatch({ type: 'converter/validationFailed', error: 'Add at least one image.' })
      return
    }

    const requestId = createId()
    activeConversionRequest.current = requestId
    dispatch({ type: 'converter/started', requestId })

    try {
      const bytes = await convertImagesToPdf(state.converter.imageQueue, state.converter.pageSize)
      const url = resultUrlFor(bytes)

      if (activeConversionRequest.current !== requestId) {
        URL.revokeObjectURL(url)
        return
      }

      activeConversionRequest.current = null
      dispatch({ type: 'converter/succeeded', requestId, resultUrl: url, resultBytes: bytes })
    } catch (error) {
      if (activeConversionRequest.current !== requestId) return
      activeConversionRequest.current = null
      dispatch({
        type: 'converter/failed',
        requestId,
        error: `Could not convert: ${errorMessage(error)}`,
      })
    }
  }, [state.converter.imageQueue, state.converter.pageSize])

  const sendConvertedToMerge = useCallback(() => {
    const { imageQueue, resultBytes } = state.converter
    if (!resultBytes) return

    const baseName = imageQueue.length === 1
      ? imageQueue[0].file.name.replace(/\.[^.]+$/, '')
      : 'converted-images'
    const convertedFile = new File([new Uint8Array(resultBytes)], `${baseName}.pdf`, {
      type: 'application/pdf',
    })

    invalidateMergeRequest()
    dispatch({ type: 'queue/added', items: createQueuedFiles([convertedFile]) })
  }, [state.converter])

  return {
    state,
    addPdfFiles,
    removePdfFile,
    movePdfFile,
    clearPdfFiles,
    changeWatermark,
    setPdfDragging,
    generateMergedPdf,
    addConvertImages,
    removeConvertImage,
    clearConvertImages,
    changePageSize,
    setConverterDragging,
    convertImages,
    sendConvertedToMerge,
  }
}
