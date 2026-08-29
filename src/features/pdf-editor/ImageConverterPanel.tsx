import { FileDropzone } from '../../components/FileDropzone'
import { QueuedFileList } from '../../components/QueuedFileList'

import type { ConverterState, PageSize } from './editorReducer'

interface ImageConverterPanelProps {
  readonly converter: ConverterState
  readonly isDragging: boolean
  readonly onImagesAdded: (files: readonly File[]) => void
  readonly onDragChange: (isDragging: boolean) => void
  readonly onRemoveImage: (id: string) => void
  readonly onClearImages: () => void
  readonly onPageSizeChange: (pageSize: PageSize) => void
  readonly onConvert: () => void
  readonly onSendToMerge: () => void
}

export function ImageConverterPanel({
  converter,
  isDragging,
  onImagesAdded,
  onDragChange,
  onRemoveImage,
  onClearImages,
  onPageSizeChange,
  onConvert,
  onSendToMerge,
}: ImageConverterPanelProps) {
  const isConverting = converter.status === 'running'

  return (
    <section className="panel">
      <h2>Convert to PDF</h2>
      <p className="hint converter-intro">Turn one or more images into a PDF (each image becomes a page).</p>

      <FileDropzone
        accept="image/png,image/jpeg"
        multiple
        label="Drag and drop images here, or click to browse"
        isDragging={isDragging}
        onDraggingChange={onDragChange}
        onFiles={onImagesAdded}
      />

      <QueuedFileList
        items={converter.imageQueue}
        summary={`${converter.imageQueue.length} image${converter.imageQueue.length === 1 ? '' : 's'}`}
        onClear={onClearImages}
        onRemove={onRemoveImage}
      />

      <label className="page-size-label">
        Page size
        <select
          value={converter.pageSize}
          onChange={(event) => onPageSizeChange(event.currentTarget.value as PageSize)}
        >
          <option value="fit">Match image size</option>
          <option value="a4">A4 (fit image)</option>
          <option value="letter">Letter (fit image)</option>
        </select>
      </label>

      <button className="primary" type="button" onClick={onConvert} disabled={isConverting}>
        {isConverting ? 'Converting…' : 'Convert to PDF'}
      </button>

      {converter.error && <p className="error" role="alert">{converter.error}</p>}

      {converter.resultUrl && (
        <div className="conversion-result">
          <a className="primary download" href={converter.resultUrl} download="converted.pdf">⬇ Download PDF</a>
          <button className="primary secondary" type="button" onClick={onSendToMerge}>
            ＋ Add to PDFs list (for merging)
          </button>
          <iframe title="Converted PDF preview" src={converter.resultUrl} className="preview converted-preview" />
        </div>
      )}
    </section>
  )
}
