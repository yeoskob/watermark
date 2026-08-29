import { useState } from 'react'
import FileDrop from '../../shared/FileDrop'
import FileList from '../../shared/FileList'
import { isImage, partition, withId } from '../../shared/files'
import { usePdfUrl } from '../../shared/useObjectUrl'
import { imagesToPdf } from './convert'

export default function ConvertPanel({ onAddToMerge }) {
  const [images, setImages] = useState([])
  const [pageSize, setPageSize] = useState('fit')
  const [bytes, setBytes] = useState(null)
  const [url, setUrl] = usePdfUrl()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const reset = () => { setUrl(null); setBytes(null) }

  const addImages = (fileList) => {
    const { valid, skipped } = partition(fileList, isImage)
    if (valid.length === 0) return setError('Please choose PNG or JPG images.')
    setError(skipped ? 'Some files were skipped (not images).' : null)
    setImages((prev) => [...prev, ...valid.map(withId)])
    reset()
  }

  async function convert() {
    if (images.length === 0) return setError('Add at least one image.')
    setBusy(true)
    setError(null)
    try {
      const out = await imagesToPdf(images.map((i) => i.file), pageSize)
      setBytes(out)
      setUrl(out)
    } catch (err) {
      console.error(err)
      setError('Could not convert: ' + (err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  const sendToMerge = () => {
    if (!bytes) return
    const base = images.length === 1 ? images[0].file.name.replace(/\.[^.]+$/, '') : 'converted-images'
    onAddToMerge(new File([bytes], base + '.pdf', { type: 'application/pdf' }))
  }

  return (
    <section className="panel">
      <h2>Convert to PDF</h2>
      <p className="hint" style={{ margin: '0 0 12px' }}>Turn one or more images into a PDF (each image becomes a page).</p>

      <FileDrop accept="image/png,image/jpeg" multiple onFiles={addImages}>
        Drag &amp; drop images here, or click to browse
      </FileDrop>

      <FileList
        items={images}
        label={`${images.length} image${images.length > 1 ? 's' : ''}`}
        onRemove={(id) => { setImages((prev) => prev.filter((i) => i.id !== id)); reset() }}
        onClear={() => { setImages([]); reset() }}
      />

      <label style={{ marginTop: 14 }}>Page size
        <select value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
          <option value="fit">Match image size</option>
          <option value="a4">A4 (fit image)</option>
          <option value="letter">Letter (fit image)</option>
        </select>
      </label>

      <button className="primary" onClick={convert} disabled={busy}>
        {busy ? 'Converting…' : 'Convert to PDF'}
      </button>

      {error && <p className="error">{error}</p>}

      {url && (
        <div className="stack">
          <a className="primary download" style={{ margin: 0 }} href={url} download="converted.pdf">⬇ Download PDF</a>
          <button className="primary secondary" onClick={sendToMerge}>＋ Add to PDFs list (for merging)</button>
          <iframe title="converted preview" src={url} className="preview" style={{ height: 320 }} />
        </div>
      )}
    </section>
  )
}
