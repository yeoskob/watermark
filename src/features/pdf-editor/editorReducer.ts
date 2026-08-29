/**
 * State and transitions for the PDF editor screen.
 *
 * This module deliberately contains no browser side effects. Components own
 * reading files, creating/revoking object URLs, and starting async work; they
 * report the outcome to this reducer using a request id. That makes stale async
 * results harmless when a user changes the input while a job is running.
 */

export type WatermarkType = 'text' | 'image'
export type WatermarkLayout = 'diagonal' | 'center' | 'tile'
export type PageSize = 'fit' | 'a4' | 'letter'
export type OperationStatus = 'idle' | 'running' | 'succeeded' | 'failed'
export type DropZone = 'pdfQueue' | 'converter'

export interface QueuedFile {
  readonly id: string
  readonly file: File
}

export interface WatermarkConfig {
  readonly enabled: boolean
  readonly type: WatermarkType
  readonly text: string
  readonly fontSize: number
  readonly color: string
  readonly opacity: number
  readonly rotation: number
  readonly layout: WatermarkLayout
  readonly imageFile: File | null
  readonly imageScale: number
}

export interface ProcessingState {
  readonly status: OperationStatus
  /** Identifies the async job allowed to update this state. */
  readonly requestId: string | null
  readonly resultUrl: string | null
  readonly error: string | null
}

export interface ConverterState {
  readonly imageQueue: readonly QueuedFile[]
  readonly pageSize: PageSize
  readonly status: OperationStatus
  /** Identifies the async job allowed to update this state. */
  readonly requestId: string | null
  readonly resultUrl: string | null
  /** The generated PDF bytes, kept for adding the conversion to the PDF queue. */
  readonly resultBytes: Uint8Array | null
  readonly error: string | null
}

export interface DragState {
  readonly pdfQueue: boolean
  readonly converter: boolean
}

export interface PdfEditorState {
  readonly pdfQueue: readonly QueuedFile[]
  readonly watermark: WatermarkConfig
  readonly processing: ProcessingState
  readonly converter: ConverterState
  readonly drag: DragState
}

export type EditorAction =
  | { readonly type: 'queue/added'; readonly items: readonly QueuedFile[] }
  | { readonly type: 'queue/removed'; readonly id: string }
  | { readonly type: 'queue/moved'; readonly fromIndex: number; readonly toIndex: number }
  | { readonly type: 'queue/cleared' }
  | { readonly type: 'watermark/changed'; readonly changes: Partial<WatermarkConfig> }
  | { readonly type: 'processing/started'; readonly requestId: string }
  | { readonly type: 'processing/succeeded'; readonly requestId: string; readonly resultUrl: string }
  | { readonly type: 'processing/failed'; readonly requestId: string; readonly error: string }
  | { readonly type: 'processing/validationFailed'; readonly error: string }
  | { readonly type: 'processing/cancelled'; readonly requestId: string }
  | { readonly type: 'processing/cleared' }
  | { readonly type: 'converter/imagesAdded'; readonly items: readonly QueuedFile[] }
  | { readonly type: 'converter/imageRemoved'; readonly id: string }
  | { readonly type: 'converter/imagesCleared' }
  | { readonly type: 'converter/pageSizeChanged'; readonly pageSize: PageSize }
  | { readonly type: 'converter/started'; readonly requestId: string }
  | {
      readonly type: 'converter/succeeded'
      readonly requestId: string
      readonly resultUrl: string
      readonly resultBytes: Uint8Array
    }
  | { readonly type: 'converter/failed'; readonly requestId: string; readonly error: string }
  | { readonly type: 'converter/validationFailed'; readonly error: string }
  | { readonly type: 'converter/cancelled'; readonly requestId: string }
  | { readonly type: 'converter/resultCleared' }
  | { readonly type: 'drag/changed'; readonly zone: DropZone; readonly isDragging: boolean }

const defaultWatermark: WatermarkConfig = {
  enabled: true,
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

const idleProcessing = (): ProcessingState => ({
  status: 'idle',
  requestId: null,
  resultUrl: null,
  error: null,
})

const idleConverterResult = (): Pick<
  ConverterState,
  'status' | 'requestId' | 'resultUrl' | 'resultBytes' | 'error'
> => ({
  status: 'idle',
  requestId: null,
  resultUrl: null,
  resultBytes: null,
  error: null,
})

/** Creates a fresh state object for useReducer and for test isolation. */
export const createInitialEditorState = (): PdfEditorState => ({
  pdfQueue: [],
  watermark: { ...defaultWatermark },
  processing: idleProcessing(),
  converter: {
    imageQueue: [],
    pageSize: 'fit',
    ...idleConverterResult(),
  },
  drag: {
    pdfQueue: false,
    converter: false,
  },
})

/** A convenient initial value when a component does not need a fresh factory. */
export const initialEditorState: PdfEditorState = createInitialEditorState()

const invalidateProcessing = (): ProcessingState => idleProcessing()

const resetConverterResult = (converter: ConverterState): ConverterState => ({
  ...converter,
  ...idleConverterResult(),
})

const appendUniqueItems = (
  queue: readonly QueuedFile[],
  incoming: readonly QueuedFile[],
): readonly QueuedFile[] => {
  if (incoming.length === 0) return queue

  const ids = new Set(queue.map(({ id }) => id))
  const uniqueIncoming = incoming.filter(({ id }) => {
    if (ids.has(id)) return false
    ids.add(id)
    return true
  })

  return uniqueIncoming.length === 0 ? queue : [...queue, ...uniqueIncoming]
}

const moveItem = <T,>(items: readonly T[], fromIndex: number, toIndex: number): readonly T[] => {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items
  }

  const next = [...items]
  const [item] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, item)
  return next
}

/**
 * Pure editor state machine. Object URL cleanup must stay in the component
 * layer, because reducers cannot safely perform side effects.
 */
export function editorReducer(state: PdfEditorState, action: EditorAction): PdfEditorState {
  switch (action.type) {
    case 'queue/added': {
      const pdfQueue = appendUniqueItems(state.pdfQueue, action.items)
      if (pdfQueue === state.pdfQueue) return state
      return { ...state, pdfQueue, processing: invalidateProcessing() }
    }

    case 'queue/removed': {
      const pdfQueue = state.pdfQueue.filter((item) => item.id !== action.id)
      if (pdfQueue.length === state.pdfQueue.length) return state
      return { ...state, pdfQueue, processing: invalidateProcessing() }
    }

    case 'queue/moved': {
      const pdfQueue = moveItem(state.pdfQueue, action.fromIndex, action.toIndex)
      if (pdfQueue === state.pdfQueue) return state
      return { ...state, pdfQueue, processing: invalidateProcessing() }
    }

    case 'queue/cleared':
      if (state.pdfQueue.length === 0 && state.processing.status === 'idle') return state
      return { ...state, pdfQueue: [], processing: invalidateProcessing() }

    case 'watermark/changed':
      return {
        ...state,
        watermark: { ...state.watermark, ...action.changes },
        processing: invalidateProcessing(),
      }

    case 'processing/started':
      return {
        ...state,
        processing: {
          status: 'running',
          requestId: action.requestId,
          resultUrl: null,
          error: null,
        },
      }

    case 'processing/succeeded':
      if (state.processing.status !== 'running' || state.processing.requestId !== action.requestId) {
        return state
      }
      return {
        ...state,
        processing: {
          status: 'succeeded',
          requestId: null,
          resultUrl: action.resultUrl,
          error: null,
        },
      }

    case 'processing/failed':
      if (state.processing.status !== 'running' || state.processing.requestId !== action.requestId) {
        return state
      }
      return {
        ...state,
        processing: {
          status: 'failed',
          requestId: null,
          resultUrl: null,
          error: action.error,
        },
      }

    case 'processing/validationFailed':
      return {
        ...state,
        processing: {
          status: 'failed',
          requestId: null,
          resultUrl: null,
          error: action.error,
        },
      }

    case 'processing/cancelled':
      if (state.processing.status !== 'running' || state.processing.requestId !== action.requestId) {
        return state
      }
      return { ...state, processing: idleProcessing() }

    case 'processing/cleared':
      if (state.processing.status === 'idle') return state
      return { ...state, processing: idleProcessing() }

    case 'converter/imagesAdded': {
      const imageQueue = appendUniqueItems(state.converter.imageQueue, action.items)
      if (imageQueue === state.converter.imageQueue) return state
      return {
        ...state,
        converter: resetConverterResult({ ...state.converter, imageQueue }),
      }
    }

    case 'converter/imageRemoved': {
      const imageQueue = state.converter.imageQueue.filter((item) => item.id !== action.id)
      if (imageQueue.length === state.converter.imageQueue.length) return state
      return {
        ...state,
        converter: resetConverterResult({ ...state.converter, imageQueue }),
      }
    }

    case 'converter/imagesCleared':
      if (state.converter.imageQueue.length === 0 && state.converter.status === 'idle') return state
      return {
        ...state,
        converter: resetConverterResult({ ...state.converter, imageQueue: [] }),
      }

    case 'converter/pageSizeChanged':
      if (state.converter.pageSize === action.pageSize) return state
      return {
        ...state,
        converter: resetConverterResult({ ...state.converter, pageSize: action.pageSize }),
      }

    case 'converter/started':
      return {
        ...state,
        converter: {
          ...state.converter,
          status: 'running',
          requestId: action.requestId,
          resultUrl: null,
          resultBytes: null,
          error: null,
        },
      }

    case 'converter/succeeded':
      if (state.converter.status !== 'running' || state.converter.requestId !== action.requestId) {
        return state
      }
      return {
        ...state,
        converter: {
          ...state.converter,
          status: 'succeeded',
          requestId: null,
          resultUrl: action.resultUrl,
          // Copy the mutable input so callers cannot mutate reducer state later.
          resultBytes: new Uint8Array(action.resultBytes),
          error: null,
        },
      }

    case 'converter/failed':
      if (state.converter.status !== 'running' || state.converter.requestId !== action.requestId) {
        return state
      }
      return {
        ...state,
        converter: {
          ...state.converter,
          status: 'failed',
          requestId: null,
          resultUrl: null,
          resultBytes: null,
          error: action.error,
        },
      }

    case 'converter/validationFailed':
      return {
        ...state,
        converter: {
          ...state.converter,
          status: 'failed',
          requestId: null,
          resultUrl: null,
          resultBytes: null,
          error: action.error,
        },
      }

    case 'converter/cancelled':
      if (state.converter.status !== 'running' || state.converter.requestId !== action.requestId) {
        return state
      }
      return { ...state, converter: resetConverterResult(state.converter) }

    case 'converter/resultCleared':
      if (
        state.converter.status === 'idle' &&
        state.converter.resultUrl === null &&
        state.converter.resultBytes === null &&
        state.converter.error === null
      ) {
        return state
      }
      return { ...state, converter: resetConverterResult(state.converter) }

    case 'drag/changed':
      if (state.drag[action.zone] === action.isDragging) return state
      return {
        ...state,
        drag: { ...state.drag, [action.zone]: action.isDragging },
      }

    default:
      return state
  }
}
