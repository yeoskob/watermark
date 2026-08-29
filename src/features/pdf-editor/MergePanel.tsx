import { FileDropzone } from '../../components/FileDropzone'
import { QueuedFileList } from '../../components/QueuedFileList'

import type {
  ProcessingState,
  QueuedFile,
  WatermarkConfig,
} from './editorReducer'
import { WatermarkControls } from './WatermarkControls'

interface MergePanelProps {
  readonly files: readonly QueuedFile[]
  readonly watermark: WatermarkConfig
  readonly processing: ProcessingState
  readonly isDragging: boolean
  readonly onFilesAdded: (files: readonly File[]) => void
  readonly onDragChange: (isDragging: boolean) => void
  readonly onRemoveFile: (id: string) => void
  readonly onMoveFile: (index: number, direction: -1 | 1) => void
  readonly onClearFiles: () => void
  readonly onWatermarkChange: (changes: Partial<WatermarkConfig>) => void
  readonly onGenerate: () => void
}

export function MergePanel({
  files,
  watermark,
  processing,
  isDragging,
  onFilesAdded,
  onDragChange,
  onRemoveFile,
  onMoveFile,
  onClearFiles,
  onWatermarkChange,
  onGenerate,
}: MergePanelProps) {
  const isProcessing = processing.status === 'running'
  const actionLabel = watermark.enabled ? 'Merge & watermark' : 'Merge PDFs'

  return (
    <section className="panel">
      <h2>1 · Upload PDFs</h2>
      <FileDropzone
        accept="application/pdf"
        multiple
        label="Drag and drop PDFs here, or click to browse (you can add several)"
        isDragging={isDragging}
        onDraggingChange={onDragChange}
        onFiles={onFilesAdded}
      />

      <QueuedFileList
        items={files}
        summary={`${files.length} file${files.length === 1 ? '' : 's'} — will merge in this order`}
        onClear={onClearFiles}
        onRemove={onRemoveFile}
        onMove={onMoveFile}
      />

      <WatermarkControls watermark={watermark} onChange={onWatermarkChange} />

      <button className="primary" type="button" onClick={onGenerate} disabled={isProcessing}>
        {isProcessing ? 'Processing…' : actionLabel}
      </button>

      {processing.error && <p className="error" role="alert">{processing.error}</p>}
    </section>
  )
}
