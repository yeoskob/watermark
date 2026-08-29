import type { ReactNode } from 'react'

import type { QueuedFile } from '../features/pdf-editor/editorReducer'

interface QueuedFileListProps {
  readonly items: readonly QueuedFile[]
  readonly summary: ReactNode
  readonly onClear: () => void
  readonly onRemove: (id: string) => void
  readonly onMove?: (index: number, direction: -1 | 1) => void
}

export function QueuedFileList({
  items,
  summary,
  onClear,
  onRemove,
  onMove,
}: QueuedFileListProps) {
  if (items.length === 0) return null

  return (
    <div className="filelist">
      <div className="filelist-head">
        <span>{summary}</span>
        <button className="link" type="button" onClick={onClear}>Clear all</button>
      </div>
      <ul>
        {items.map(({ id, file }, index) => (
          <li key={id}>
            <span className="num" aria-hidden="true">{index + 1}</span>
            <span className="fname" title={file.name}>{file.name}</span>
            <span className="controls">
              {onMove && (
                <>
                  <button
                    type="button"
                    onClick={() => onMove(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${file.name} up`}
                    title="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => onMove(index, 1)}
                    disabled={index === items.length - 1}
                    aria-label={`Move ${file.name} down`}
                    title="Move down"
                  >
                    ↓
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onRemove(id)}
                aria-label={`Remove ${file.name}`}
                title="Remove"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
