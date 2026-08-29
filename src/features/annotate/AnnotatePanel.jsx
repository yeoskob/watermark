import { useState, useRef, useEffect, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import FileDrop from '../../shared/FileDrop'
import { isPdf } from '../../shared/files'
import { applyEdits } from './pdfEdit'
import './annotate.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

export default function Annotate() {
  const [bytes, setBytes] = useState(null)      // original file bytes, kept for pdf-lib
  const [name, setName] = useState('')
  const [doc, setDoc] = useState(null)          // pdf.js document
  const [pageNum, setPageNum] = useState(0)     // 0-based
  const [scale, setScale] = useState(1.2)

  const [tool, setTool] = useState('pen')       // 'pen' | 'highlight' | 'text'
  const [color, setColor] = useState('#ef4444')
  const [width, setWidth] = useState(3)         // pen thickness, PDF points
  const [fontSize, setFontSize] = useState(14)
  const [opacity, setOpacity] = useState(1)

  const [annotations, setAnnotations] = useState([])
  const [rotations, setRotations] = useState({})
  const [deleted, setDeleted] = useState([])

  const [outUrl, setOutUrl] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const pageCanvas = useRef(null)
  const overlay = useRef(null)
  const viewportRef = useRef(null)
  const renderTask = useRef(null)
  const stroke = useRef(null)                   // in-progress annotation

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl) }, [outUrl])

  async function loadFile(file) {
    if (!file || !isPdf(file)) { setError('Please choose a PDF file.'); return }
    setError(null)
    const buf = await file.arrayBuffer()
    // pdf.js detaches the buffer it is handed, so give it a copy and keep ours.
    const pdf = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise
    setBytes(new Uint8Array(buf))
    setName(file.name)
    setDoc(pdf)
    setPageNum(0)
    setAnnotations([]); setRotations({}); setDeleted([]); setOutUrl(null)
  }

  // --- rendering -----------------------------------------------------------

  const redrawOverlay = useCallback((live) => {
    const cv = overlay.current
    const vp = viewportRef.current
    if (!cv || !vp) return
    const ctx = cv.getContext('2d')
    ctx.clearRect(0, 0, vp.width, vp.height)

    const toView = (x, y) => vp.convertToViewportPoint(x, y)

    for (const a of [...annotations.filter((a) => a.page === pageNum), ...(live ? [live] : [])]) {
      ctx.globalAlpha = a.opacity ?? 1
      if (a.type === 'pen') {
        ctx.strokeStyle = a.color
        ctx.lineWidth = a.width * scale
        ctx.lineCap = ctx.lineJoin = 'round'
        ctx.beginPath()
        a.points.forEach(([x, y], i) => {
          const [vx, vy] = toView(x, y)
          i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy)
        })
        ctx.stroke()
      } else if (a.type === 'highlight') {
        const [x1, y1] = toView(a.x, a.y)
        const [x2, y2] = toView(a.x + a.w, a.y + a.h)
        ctx.fillStyle = a.color
        ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1))
      } else if (a.type === 'text') {
        const [vx, vy] = toView(a.x, a.y)
        ctx.fillStyle = a.color
        ctx.font = `${a.size * scale}px Helvetica, sans-serif`
        ctx.fillText(a.text, vx, vy)
      }
    }
    ctx.globalAlpha = 1
  }, [annotations, pageNum, scale])

  // kept in a ref so re-rendering the page (expensive) does not depend on annotations
  const redrawRef = useRef(redrawOverlay)
  redrawRef.current = redrawOverlay

  useEffect(() => {
    if (!doc) return
    let cancelled = false
    renderTask.current?.cancel()
    ;(async () => {
      const page = await doc.getPage(pageNum + 1)
      if (cancelled) return
      const rotation = (page.rotate + (rotations[pageNum] || 0)) % 360
      const vp = page.getViewport({ scale, rotation })
      viewportRef.current = vp

      const dpr = window.devicePixelRatio || 1
      for (const cv of [pageCanvas.current, overlay.current]) {
        cv.width = vp.width * dpr
        cv.height = vp.height * dpr
        cv.style.width = vp.width + 'px'
        cv.style.height = vp.height + 'px'
        cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0)
      }

      renderTask.current = page.render({
        canvasContext: pageCanvas.current.getContext('2d'),
        viewport: vp,
        transform: [dpr, 0, 0, dpr, 0, 0],
      })
      try { await renderTask.current.promise } catch { /* cancelled */ }
      if (!cancelled) redrawRef.current()
    })()
    return () => { cancelled = true }
  }, [doc, pageNum, scale, rotations])

  useEffect(() => { redrawOverlay() }, [redrawOverlay])

  // --- pointer input -------------------------------------------------------

  const pdfPoint = (e) => viewportRef.current.convertToPdfPoint(e.nativeEvent.offsetX, e.nativeEvent.offsetY)

  function onPointerDown(e) {
    if (!viewportRef.current) return
    const [x, y] = pdfPoint(e)

    if (tool === 'text') {
      // ponytail: native prompt() for the text; swap for an inline input if people ask
      const text = prompt('Text to add:')
      if (text) setAnnotations((p) => [...p, { page: pageNum, type: 'text', text, x, y, size: fontSize, color, opacity }])
      return
    }

    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = tool === 'pen'
      ? { page: pageNum, type: 'pen', points: [[x, y]], width, color, opacity }
      : { page: pageNum, type: 'highlight', x, y, w: 0, h: 0, color, opacity }
    redrawOverlay(stroke.current)
  }

  function onPointerMove(e) {
    if (!stroke.current) return
    const [x, y] = pdfPoint(e)
    if (stroke.current.type === 'pen') stroke.current.points.push([x, y])
    else { stroke.current.w = x - stroke.current.x; stroke.current.h = y - stroke.current.y }
    redrawOverlay(stroke.current)
  }

  function onPointerUp() {
    const s = stroke.current
    stroke.current = null
    if (!s) return
    if (s.type === 'highlight') {
      if (Math.abs(s.w) < 2 || Math.abs(s.h) < 2) { redrawOverlay(); return }
      // pdf-lib wants a positive-extent rect
      if (s.w < 0) { s.x += s.w; s.w = -s.w }
      if (s.h < 0) { s.y += s.h; s.h = -s.h }
    } else if (s.points.length < 2) { redrawOverlay(); return }
    setAnnotations((p) => [...p, s])
  }

  // --- page edits ----------------------------------------------------------

  const rotate = (deg) => setRotations((p) => ({ ...p, [pageNum]: ((p[pageNum] || 0) + deg + 360) % 360 }))
  const toggleDelete = () => setDeleted((p) => p.includes(pageNum) ? p.filter((i) => i !== pageNum) : [...p, pageNum])
  const undo = () => setAnnotations((p) => p.slice(0, -1))
  const clearPage = () => setAnnotations((p) => p.filter((a) => a.page !== pageNum))

  async function exportPdf() {
    setBusy(true); setError(null)
    try {
      const out = await applyEdits(bytes, { annotations, rotations, deleted })
      setOutUrl(URL.createObjectURL(new Blob([out], { type: 'application/pdf' })))
    } catch (err) {
      console.error(err)
      setError('Could not export: ' + (err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  // --- ui ------------------------------------------------------------------

  if (!doc) {
    return (
      <section className="panel">
        <h2>Open a PDF</h2>
        <FileDrop accept="application/pdf" onFiles={(fl) => loadFile(fl[0])}>
          Drag &amp; drop a PDF here, or click to browse
        </FileDrop>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  const isDeleted = deleted.includes(pageNum)

  return (
    <div className="editor">
      <section className="panel toolbar">
        <h2>Tool</h2>
        <div className="tabs">
          <button className={tool === 'pen' ? 'active' : ''} onClick={() => setTool('pen')}>✏️ Draw</button>
          <button className={tool === 'highlight' ? 'active' : ''} onClick={() => setTool('highlight')}>🖍 Highlight</button>
          <button className={tool === 'text' ? 'active' : ''} onClick={() => setTool('text')}>T Text</button>
        </div>

        <label>Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
        {tool === 'pen' && (
          <label>Thickness: {width}
            <input type="range" min="1" max="20" value={width} onChange={(e) => setWidth(+e.target.value)} />
          </label>
        )}
        {tool === 'text' && (
          <label>Font size: {fontSize}
            <input type="range" min="6" max="72" value={fontSize} onChange={(e) => setFontSize(+e.target.value)} />
          </label>
        )}
        <label>Opacity: {Math.round(opacity * 100)}%
          <input type="range" min="0.1" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(+e.target.value)} />
        </label>

        <h2>Page {pageNum + 1} of {doc.numPages}</h2>
        <div className="btnrow">
          <button onClick={() => rotate(-90)}>↺ Rotate</button>
          <button onClick={() => rotate(90)}>↻ Rotate</button>
          <button className={isDeleted ? 'danger' : ''} onClick={toggleDelete}>
            {isDeleted ? '↩ Restore' : '🗑 Delete'}
          </button>
        </div>
        <div className="btnrow">
          <button onClick={undo} disabled={!annotations.length}>↶ Undo</button>
          <button onClick={clearPage}>Clear page</button>
        </div>

        <h2>Zoom</h2>
        <div className="btnrow">
          <button onClick={() => setScale((s) => Math.max(0.5, +(s - 0.2).toFixed(1)))}>−</button>
          <button onClick={() => setScale(1.2)}>{Math.round(scale * 100)}%</button>
          <button onClick={() => setScale((s) => Math.min(3, +(s + 0.2).toFixed(1)))}>+</button>
        </div>

        <button className="primary" onClick={exportPdf} disabled={busy} style={{ marginTop: 14 }}>
          {busy ? 'Saving…' : 'Save PDF'}
        </button>
        {outUrl && (
          <a className="primary download" style={{ marginTop: 10 }} href={outUrl}
            download={name.replace(/\.pdf$/i, '') + '-edited.pdf'}>⬇ Download</a>
        )}
        <button className="link" style={{ marginTop: 10 }} onClick={() => { setDoc(null); setBytes(null) }}>
          Open a different PDF
        </button>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="panel">
        <div className="pagenav">
          <button onClick={() => setPageNum((p) => Math.max(0, p - 1))} disabled={pageNum === 0}>← Prev</button>
          <span className="fname">{name}</span>
          <button onClick={() => setPageNum((p) => Math.min(doc.numPages - 1, p + 1))} disabled={pageNum === doc.numPages - 1}>Next →</button>
        </div>
        <div className={'stage' + (isDeleted ? ' deleted' : '')}>
          <canvas ref={pageCanvas} />
          <canvas
            ref={overlay}
            className="overlay"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        </div>
        {isDeleted && <p className="hint" style={{ marginTop: 10 }}>This page will be removed from the saved PDF.</p>}
      </section>
    </div>
  )
}
