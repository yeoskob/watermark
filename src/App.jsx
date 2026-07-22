import { useState, useRef, useCallback, useEffect } from 'react'
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib'

// --- helpers ---------------------------------------------------------------

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return { r: 0, g: 0, b: 0 }
  return {
    r: parseInt(m[1], 16) / 255,
    g: parseInt(m[2], 16) / 255,
    b: parseInt(m[3], 16) / 255,
  }
}

function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

const rad = (deg) => (deg * Math.PI) / 180
const isPdf = (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')

// --- component -------------------------------------------------------------

export default function App() {
  const [pdfFiles, setPdfFiles] = useState([]) // array of { id, file }
  const [imageFile, setImageFile] = useState(null)
  const [wmType, setWmType] = useState('text') // 'text' | 'image'
  const [applyWatermark, setApplyWatermark] = useState(true)

  const [text, setText] = useState('CONFIDENTIAL')
  const [fontSize, setFontSize] = useState(48)
  const [color, setColor] = useState('#ff0000')
  const [opacity, setOpacity] = useState(0.3)
  const [rotation, setRotation] = useState(45)
  const [layout, setLayout] = useState('diagonal') // 'diagonal' | 'center' | 'tile'
  const [imageScale, setImageScale] = useState(0.4) // fraction of page width

  const [resultUrl, setResultUrl] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [dragging, setDragging] = useState(false)

  // image -> PDF conversion card
  const [convertImages, setConvertImages] = useState([]) // array of { id, file }
  const [convertUrl, setConvertUrl] = useState(null)
  const [convertBytes, setConvertBytes] = useState(null)
  const [convertBusy, setConvertBusy] = useState(false)
  const [convertError, setConvertError] = useState(null)
  const [convertDragging, setConvertDragging] = useState(false)
  const [pageSize, setPageSize] = useState('fit') // 'fit' | 'a4' | 'letter'

  const pdfInputRef = useRef(null)
  const imgInputRef = useRef(null)
  const convertInputRef = useRef(null)

  // revoke old object URLs to avoid leaks
  useEffect(() => () => { if (resultUrl) URL.revokeObjectURL(resultUrl) }, [resultUrl])
  useEffect(() => () => { if (convertUrl) URL.revokeObjectURL(convertUrl) }, [convertUrl])

  const addPdfFiles = (fileList) => {
    const incoming = Array.from(fileList || [])
    const valid = incoming.filter(isPdf)
    if (valid.length === 0) {
      setError('Please choose one or more PDF files.')
      return
    }
    if (valid.length < incoming.length) {
      setError('Some files were skipped (not PDFs).')
    } else {
      setError(null)
    }
    setPdfFiles((prev) => [
      ...prev,
      ...valid.map((file) => ({ id: crypto.randomUUID(), file })),
    ])
    setResultUrl(null)
  }

  const removeFile = (id) => {
    setPdfFiles((prev) => prev.filter((f) => f.id !== id))
    setResultUrl(null)
  }

  const moveFile = (index, dir) => {
    setPdfFiles((prev) => {
      const next = [...prev]
      const target = index + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setResultUrl(null)
  }

  const clearAll = () => {
    setPdfFiles([])
    setResultUrl(null)
    setError(null)
  }

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    addPdfFiles(e.dataTransfer.files)
  }, [])

  async function generate() {
    if (pdfFiles.length === 0) { setError('Upload at least one PDF first.'); return }
    if (applyWatermark && wmType === 'text' && !text.trim()) { setError('Enter watermark text.'); return }
    if (applyWatermark && wmType === 'image' && !imageFile) { setError('Choose a watermark image.'); return }

    setBusy(true)
    setError(null)
    try {
      // 1. Merge all uploaded PDFs into one document, in order.
      const mergedDoc = await PDFDocument.create()
      for (const { file } of pdfFiles) {
        const bytes = await readFileAsArrayBuffer(file)
        const src = await PDFDocument.load(bytes)
        const copied = await mergedDoc.copyPages(src, src.getPageIndices())
        copied.forEach((p) => mergedDoc.addPage(p))
      }

      // 2. Optionally watermark every page of the merged document.
      if (applyWatermark) {
        await watermark(mergedDoc)
      }

      const outBytes = await mergedDoc.save()
      const blob = new Blob([outBytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      setResultUrl(url)
    } catch (err) {
      console.error(err)
      setError('Could not process the PDFs: ' + (err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  async function watermark(pdfDoc) {
    const pages = pdfDoc.getPages()

    let font, embeddedImage, imgDims
    if (wmType === 'text') {
      font = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    } else {
      const imgBytes = await readFileAsArrayBuffer(imageFile)
      const png = imageFile.type === 'image/png' || imageFile.name.toLowerCase().endsWith('.png')
      embeddedImage = png ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes)
      imgDims = embeddedImage.size()
    }

    const { r, g, b } = hexToRgb(color)
    const angle = rotation

    for (const page of pages) {
      const { width: pw, height: ph } = page.getSize()

      let wmW, wmH
      if (wmType === 'text') {
        wmW = font.widthOfTextAtSize(text, fontSize)
        wmH = font.heightAtSize(fontSize)
      } else {
        wmW = pw * imageScale
        wmH = (imgDims.height / imgDims.width) * wmW
      }

      const drawOne = (cx, cy) => {
        const a = rad(angle)
        const dx = wmW / 2
        const dy = wmH / 2
        const ax = cx - (dx * Math.cos(a) - dy * Math.sin(a))
        const ay = cy - (dx * Math.sin(a) + dy * Math.cos(a))
        if (wmType === 'text') {
          page.drawText(text, {
            x: ax, y: ay, size: fontSize, font,
            color: rgb(r, g, b), opacity: Number(opacity), rotate: degrees(angle),
          })
        } else {
          page.drawImage(embeddedImage, {
            x: ax, y: ay, width: wmW, height: wmH,
            opacity: Number(opacity), rotate: degrees(angle),
          })
        }
      }

      if (layout === 'tile') {
        const step = Math.max(wmW, wmH) * 1.6
        for (let y = step / 2; y < ph + step; y += step) {
          for (let x = step / 2; x < pw + step; x += step) drawOne(x, y)
        }
      } else {
        drawOne(pw / 2, ph / 2)
      }
    }
  }

  // --- image -> PDF conversion ---------------------------------------------

  const isImage = (f) => f.type === 'image/png' || f.type === 'image/jpeg' ||
    /\.(png|jpe?g)$/i.test(f.name)

  const addConvertImages = (fileList) => {
    const incoming = Array.from(fileList || [])
    const valid = incoming.filter(isImage)
    if (valid.length === 0) { setConvertError('Please choose PNG or JPG images.'); return }
    setConvertError(valid.length < incoming.length ? 'Some files were skipped (not images).' : null)
    setConvertImages((prev) => [...prev, ...valid.map((file) => ({ id: crypto.randomUUID(), file }))])
    setConvertUrl(null)
    setConvertBytes(null)
  }

  const removeConvertImage = (id) => {
    setConvertImages((prev) => prev.filter((f) => f.id !== id))
    setConvertUrl(null); setConvertBytes(null)
  }

  const PAGE_DIMS = { a4: [595.28, 841.89], letter: [612, 792] }

  async function convertToPdf() {
    if (convertImages.length === 0) { setConvertError('Add at least one image.'); return }
    setConvertBusy(true); setConvertError(null)
    try {
      const doc = await PDFDocument.create()
      for (const { file } of convertImages) {
        const bytes = await readFileAsArrayBuffer(file)
        const png = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')
        const img = png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)

        if (pageSize === 'fit') {
          // page matches the image's pixel dimensions
          const page = doc.addPage([img.width, img.height])
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
        } else {
          // fit image (preserving aspect ratio) centered on a fixed page size
          const [pw, ph] = PAGE_DIMS[pageSize]
          const page = doc.addPage([pw, ph])
          const scale = Math.min(pw / img.width, ph / img.height)
          const w = img.width * scale
          const h = img.height * scale
          page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
        }
      }
      const outBytes = await doc.save()
      setConvertBytes(outBytes)
      const url = URL.createObjectURL(new Blob([outBytes], { type: 'application/pdf' }))
      setConvertUrl(url)
    } catch (err) {
      console.error(err)
      setConvertError('Could not convert: ' + (err?.message || err))
    } finally {
      setConvertBusy(false)
    }
  }

  const sendConvertedToMerge = () => {
    if (!convertBytes) return
    const name = (convertImages.length === 1
      ? convertImages[0].file.name.replace(/\.[^.]+$/, '')
      : 'converted-images') + '.pdf'
    const file = new File([convertBytes], name, { type: 'application/pdf' })
    setPdfFiles((prev) => [...prev, { id: crypto.randomUUID(), file }])
    setResultUrl(null)
  }

  const downloadName = 'merged-watermarked.pdf'

  return (
    <div className="app">
      <header>
        <h1>PDF Merger &amp; Watermarker</h1>
        <p className="sub">Upload multiple PDFs, merge them into one, optionally add a text or image watermark, then download. Everything runs in your browser.</p>
      </header>

      <div className="grid">
        {/* Left: controls */}
        <section className="panel">
          <h2>1 · Upload PDFs</h2>
          <div
            className={'dropzone' + (dragging ? ' dragging' : '')}
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => pdfInputRef.current?.click()}
          >
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              multiple
              hidden
              onChange={(e) => { addPdfFiles(e.target.files); e.target.value = '' }}
            />
            <span>Drag &amp; drop PDFs here, or click to browse (you can add several)</span>
          </div>

          {pdfFiles.length > 0 && (
            <div className="filelist">
              <div className="filelist-head">
                <span>{pdfFiles.length} file{pdfFiles.length > 1 ? 's' : ''} — will merge in this order</span>
                <button className="link" onClick={clearAll}>Clear all</button>
              </div>
              <ul>
                {pdfFiles.map(({ id, file }, i) => (
                  <li key={id}>
                    <span className="num">{i + 1}</span>
                    <span className="fname" title={file.name}>{file.name}</span>
                    <span className="controls">
                      <button onClick={() => moveFile(i, -1)} disabled={i === 0} title="Move up">↑</button>
                      <button onClick={() => moveFile(i, 1)} disabled={i === pdfFiles.length - 1} title="Move down">↓</button>
                      <button onClick={() => removeFile(id)} title="Remove">✕</button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2>
            2 · Watermark
            <label className="toggle">
              <input type="checkbox" checked={applyWatermark} onChange={(e) => setApplyWatermark(e.target.checked)} />
              <span>{applyWatermark ? 'On' : 'Off'}</span>
            </label>
          </h2>

          {applyWatermark && (
            <>
              <div className="tabs">
                <button className={wmType === 'text' ? 'active' : ''} onClick={() => setWmType('text')}>Text</button>
                <button className={wmType === 'image' ? 'active' : ''} onClick={() => setWmType('image')}>Image</button>
              </div>

              {wmType === 'text' ? (
                <>
                  <label>Text
                    <input type="text" value={text} onChange={(e) => setText(e.target.value)} />
                  </label>
                  <div className="row">
                    <label>Font size: {fontSize}px
                      <input type="range" min="12" max="160" value={fontSize} onChange={(e) => setFontSize(+e.target.value)} />
                    </label>
                    <label>Color
                      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <label>Watermark image (PNG or JPG)
                    <input
                      ref={imgInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  {imageFile && <p className="hint">Selected: {imageFile.name}</p>}
                  <label>Size: {Math.round(imageScale * 100)}% of page width
                    <input type="range" min="0.1" max="1" step="0.05" value={imageScale} onChange={(e) => setImageScale(+e.target.value)} />
                  </label>
                </>
              )}

              <div className="row">
                <label>Opacity: {Math.round(opacity * 100)}%
                  <input type="range" min="0.05" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(+e.target.value)} />
                </label>
                <label>Rotation: {rotation}°
                  <input type="range" min="0" max="360" value={rotation} onChange={(e) => setRotation(+e.target.value)} />
                </label>
              </div>

              <label>Layout
                <select value={layout} onChange={(e) => setLayout(e.target.value)}>
                  <option value="diagonal">Single (centered / diagonal)</option>
                  <option value="center">Single (centered)</option>
                  <option value="tile">Tiled (repeat across page)</option>
                </select>
              </label>
            </>
          )}

          <button className="primary" onClick={generate} disabled={busy}>
            {busy ? 'Processing…' : (applyWatermark ? 'Merge & watermark' : 'Merge PDFs')}
          </button>

          {error && <p className="error">{error}</p>}
        </section>

        {/* Right: preview */}
        <section className="panel">
          <h2>Preview</h2>
          {resultUrl ? (
            <>
              <a className="primary download" href={resultUrl} download={downloadName}>⬇ Download PDF</a>
              <iframe title="preview" src={resultUrl} className="preview" />
            </>
          ) : (
            <div className="placeholder">
              The merged PDF will appear here after you click <strong>{applyWatermark ? 'Merge & watermark' : 'Merge PDFs'}</strong>.
            </div>
          )}
        </section>

        {/* Convert image(s) to PDF */}
        <section className="panel">
          <h2>Convert to PDF</h2>
          <p className="hint" style={{ margin: '0 0 12px' }}>Turn one or more images into a PDF (each image becomes a page).</p>

          <div
            className={'dropzone' + (convertDragging ? ' dragging' : '')}
            onDragOver={(e) => { e.preventDefault(); setConvertDragging(true) }}
            onDragLeave={() => setConvertDragging(false)}
            onDrop={(e) => { e.preventDefault(); setConvertDragging(false); addConvertImages(e.dataTransfer.files) }}
            onClick={() => convertInputRef.current?.click()}
          >
            <input
              ref={convertInputRef}
              type="file"
              accept="image/png,image/jpeg"
              multiple
              hidden
              onChange={(e) => { addConvertImages(e.target.files); e.target.value = '' }}
            />
            <span>Drag &amp; drop images here, or click to browse</span>
          </div>

          {convertImages.length > 0 && (
            <div className="filelist">
              <div className="filelist-head">
                <span>{convertImages.length} image{convertImages.length > 1 ? 's' : ''}</span>
                <button className="link" onClick={() => { setConvertImages([]); setConvertUrl(null); setConvertBytes(null) }}>Clear all</button>
              </div>
              <ul>
                {convertImages.map(({ id, file }, i) => (
                  <li key={id}>
                    <span className="num">{i + 1}</span>
                    <span className="fname" title={file.name}>{file.name}</span>
                    <span className="controls">
                      <button onClick={() => removeConvertImage(id)} title="Remove">✕</button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <label style={{ marginTop: 14 }}>Page size
            <select value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
              <option value="fit">Match image size</option>
              <option value="a4">A4 (fit image)</option>
              <option value="letter">Letter (fit image)</option>
            </select>
          </label>

          <button className="primary" onClick={convertToPdf} disabled={convertBusy}>
            {convertBusy ? 'Converting…' : 'Convert to PDF'}
          </button>

          {convertError && <p className="error">{convertError}</p>}

          {convertUrl && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <a className="primary download" style={{ margin: 0 }} href={convertUrl} download="converted.pdf">⬇ Download PDF</a>
              <button className="primary" style={{ background: 'var(--panel-2)', border: '1px solid var(--border)' }} onClick={sendConvertedToMerge}>
                ＋ Add to PDFs list (for merging)
              </button>
              <iframe title="converted preview" src={convertUrl} className="preview" style={{ height: 320 }} />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
