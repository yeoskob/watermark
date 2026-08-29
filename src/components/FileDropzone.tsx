import { useRef, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react'

interface FileDropzoneProps {
  readonly accept: string
  readonly label: string
  readonly multiple?: boolean
  readonly isDragging: boolean
  readonly onDraggingChange: (isDragging: boolean) => void
  readonly onFiles: (files: readonly File[]) => void
}

/**
 * A keyboard-accessible file picker that also accepts dragged files.
 *
 * It deliberately only reports browser File objects. Validation belongs to
 * the feature that knows whether it expects PDFs or images.
 */
export function FileDropzone({
  accept,
  label,
  multiple = false,
  isDragging,
  onDraggingChange,
  onFiles,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const openPicker = () => inputRef.current?.click()

  const reportFiles = (files: FileList | null) => {
    if (files && files.length > 0) onFiles(Array.from(files))
  }

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    reportFiles(event.currentTarget.files)
    // Let a user choose the same file again after removing it from the queue.
    event.currentTarget.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    onDraggingChange(false)
    reportFiles(event.dataTransfer.files)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  return (
    <div
      className={`dropzone${isDragging ? ' dragging' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={openPicker}
      onKeyDown={handleKeyDown}
      onDragOver={(event) => {
        event.preventDefault()
        onDraggingChange(true)
      }}
      onDragLeave={() => onDraggingChange(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onChange={handleInputChange}
      />
      <span>{label}</span>
    </div>
  )
}
