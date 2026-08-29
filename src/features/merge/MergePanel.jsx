import { useState, useEffect } from 'react'
import FileDrop from '../../shared/FileDrop'
import FileList from '../../shared/FileList'
import { isPdf, partition, withId } from '../../shared/files'
import { usePdfUrl } from '../../shared/useObjectUrl'
import WatermarkFields from '../watermark/WatermarkFields'
import { defaultWatermark, validateWatermark, applyWatermark } from '../watermark/watermark'
import { mergePdfs } from './merge'

export default function MergePanel({ files, setFiles }) {
  const [enabled, setEnabled] = useState(true)
  const [wm, setWm] = useState(defaultWatermark)
  const [resultUrl, setResultUrl] = usePdfUrl()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  // any change to the input list invalidates the last result
  useEffect(() => { setResultUrl(null) }, [files])

  const addFiles = (fileList) => {
    const { valid, skipped } = partition(fileList, isPdf)
    if (valid.length === 0) return setError('Please choose one or more PDF files.')
    setError(skipped ? 'Some files were skipped (not PDFs).' : null)
    setFiles((prev) => [...prev, ...valid.map(withId)])
  }

  const removeFile = (id) => setFiles((prev) => prev.filter((f) => f.id !== id))

  const moveFile = (index, dir) => {
    setFiles((prev) => {
      const next = [...prev]
      const target = index + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const clearAll = () => { setFiles([]); setError(null) }

  async function generate() {
    if (files.length === 0) return setError('Upload at least one PDF first.')
    const invalid = enabled && validateWatermark(wm)
    if (invalid) return setError(invalid)

    setBusy(true)
    setError(null)
    try {
      const doc = await mergePdfs(files.map((f) => f.file))
      if (enabled) await applyWatermark(doc, wm)
      setResultUrl(await doc.save())
    } catch (err) {
      console.error(err)
      setError('Could not process the PDFs: ' + (err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  const action = enabled ? 'Merge & watermark' : 'Merge PDFs'

  return (
    <>
      <section className="panel">
        <h2>1 · Upload PDFs</h2>
        <FileDrop accept="application/pdf" multiple onFiles={addFiles}>
          Drag &amp; drop PDFs here, or click to browse (you can add several)
        </FileDrop>

        <FileList
          items={files}
          label={`${files.length} file${files.length > 1 ? 's' : ''} — will merge in this order`}
          onRemove={removeFile}
          onMove={moveFile}
          onClear={clearAll}
        />

        <h2>
          2 · Watermark
          <label className="toggle">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            <span>{enabled ? 'On' : 'Off'}</span>
          </label>
        </h2>

        {enabled && <WatermarkFields value={wm} onChange={setWm} />}

        <button className="primary" onClick={generate} disabled={busy}>
          {busy ? 'Processing…' : action}
        </button>

        {error && <p className="error">{error}</p>}
      </section>

      <section className="panel">
        <h2>Preview</h2>
        {resultUrl ? (
          <>
            <a className="primary download" href={resultUrl} download="merged-watermarked.pdf">⬇ Download PDF</a>
            <iframe title="preview" src={resultUrl} className="preview" />
          </>
        ) : (
          <div className="placeholder">
            The merged PDF will appear here after you click <strong>{action}</strong>.
          </div>
        )}
      </section>
    </>
  )
}
