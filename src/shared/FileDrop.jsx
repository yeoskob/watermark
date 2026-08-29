import { useState, useRef } from 'react'

/** Click-or-drag file input. `accept` is an <input accept> string. */
export default function FileDrop({ accept, multiple, onFiles, children }) {
  const [dragging, setDragging] = useState(false)
  const input = useRef(null)

  return (
    <div
      className={'dropzone' + (dragging ? ' dragging' : '')}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files) }}
      onClick={() => input.current?.click()}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }}
      />
      <span>{children}</span>
    </div>
  )
}
