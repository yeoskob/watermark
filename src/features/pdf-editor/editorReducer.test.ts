import { describe, expect, it } from 'vitest'

import {
  createInitialEditorState,
  editorReducer,
  type QueuedFile,
} from './editorReducer'

// The reducer only needs File's identity and metadata, so tests do not depend
// on a DOM/File implementation being present in the test runtime.
const queuedFile = (id: string, name = `${id}.pdf`): QueuedFile => ({
  id,
  file: { name, type: 'application/pdf' } as File,
})

describe('editorReducer', () => {
  it('adds, reorders, and removes PDF queue items while invalidating an old result', () => {
    const first = queuedFile('first')
    const second = queuedFile('second')
    const withResult = {
      ...createInitialEditorState(),
      processing: {
        status: 'succeeded' as const,
        requestId: null,
        resultUrl: 'blob:old-result',
        error: null,
      },
    }

    const added = editorReducer(withResult, {
      type: 'queue/added',
      items: [first, second, first],
    })
    const moved = editorReducer(added, {
      type: 'queue/moved',
      fromIndex: 1,
      toIndex: 0,
    })
    const removed = editorReducer(moved, { type: 'queue/removed', id: 'first' })

    expect(added.pdfQueue.map(({ id }) => id)).toEqual(['first', 'second'])
    expect(added.processing).toEqual({
      status: 'idle',
      requestId: null,
      resultUrl: null,
      error: null,
    })
    expect(moved.pdfQueue.map(({ id }) => id)).toEqual(['second', 'first'])
    expect(removed.pdfQueue.map(({ id }) => id)).toEqual(['second'])
  })

  it('changes watermark configuration without mutating the previous state', () => {
    const before = createInitialEditorState()
    const after = editorReducer(before, {
      type: 'watermark/changed',
      changes: { type: 'image', opacity: 0.5, layout: 'tile' },
    })

    expect(before.watermark).toMatchObject({ type: 'text', opacity: 0.3, layout: 'diagonal' })
    expect(after.watermark).toMatchObject({ type: 'image', opacity: 0.5, layout: 'tile' })
    expect(after.processing.status).toBe('idle')
  })

  it('accepts only the completion that belongs to the active PDF processing job', () => {
    const running = editorReducer(createInitialEditorState(), {
      type: 'processing/started',
      requestId: 'job-2',
    })
    const stale = editorReducer(running, {
      type: 'processing/succeeded',
      requestId: 'job-1',
      resultUrl: 'blob:stale',
    })
    const completed = editorReducer(stale, {
      type: 'processing/succeeded',
      requestId: 'job-2',
      resultUrl: 'blob:current',
    })

    expect(stale).toBe(running)
    expect(completed.processing).toEqual({
      status: 'succeeded',
      requestId: null,
      resultUrl: 'blob:current',
      error: null,
    })
  })

  it('resets a conversion result when its input changes and copies its output bytes', () => {
    const image = queuedFile('image-1', 'scan.png')
    const withImage = editorReducer(createInitialEditorState(), {
      type: 'converter/imagesAdded',
      items: [image],
    })
    const running = editorReducer(withImage, {
      type: 'converter/started',
      requestId: 'conversion-1',
    })
    const bytes = new Uint8Array([1, 2, 3])
    const completed = editorReducer(running, {
      type: 'converter/succeeded',
      requestId: 'conversion-1',
      resultUrl: 'blob:converted',
      resultBytes: bytes,
    })
    bytes[0] = 99
    const pageSizeChanged = editorReducer(completed, {
      type: 'converter/pageSizeChanged',
      pageSize: 'a4',
    })

    expect(completed.converter.resultBytes).toEqual(new Uint8Array([1, 2, 3]))
    expect(pageSizeChanged.converter).toMatchObject({
      pageSize: 'a4',
      status: 'idle',
      resultUrl: null,
      resultBytes: null,
      error: null,
    })
  })

  it('tracks PDF and image converter drag state independently', () => {
    const pdfDragging = editorReducer(createInitialEditorState(), {
      type: 'drag/changed',
      zone: 'pdfQueue',
      isDragging: true,
    })
    const bothDragging = editorReducer(pdfDragging, {
      type: 'drag/changed',
      zone: 'converter',
      isDragging: true,
    })

    expect(pdfDragging.drag).toEqual({ pdfQueue: true, converter: false })
    expect(bothDragging.drag).toEqual({ pdfQueue: true, converter: true })
  })
})
