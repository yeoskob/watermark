import { lazy, Suspense, useEffect, useState } from 'react'
import { PdfPreview } from './components/PdfPreview'
import { ImageConverterPanel } from './features/pdf-editor/ImageConverterPanel'
import { MergePanel } from './features/pdf-editor/MergePanel'
import { usePdfWorkspace } from './features/pdf-editor/usePdfWorkspace'

const ModelSample = lazy(() => import('./features/model-viewer/ModelSample'))

export default function App() {
  const [showModel, setShowModel] = useState(() => window.location.hash === '#/3d-sample')
  useEffect(() => {
    const syncRoute = () => setShowModel(window.location.hash === '#/3d-sample')
    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])
  const workspace = usePdfWorkspace()
  const { state } = workspace
  const mergeActionLabel = state.watermark.enabled ? 'Merge & watermark' : 'Merge PDFs'

  return (
    <div className="app">
      <nav className="app-nav" aria-label="Main navigation">
        <a href="#/" aria-current={!showModel ? 'page' : undefined}>PDF Tools</a>
        <a href="#/3d-sample" aria-current={showModel ? 'page' : undefined}>3D Sample</a>
      </nav>
      {showModel && <Suspense fallback={<p role="status">Loading 3D viewer…</p>}><ModelSample /></Suspense>}
      <div hidden={showModel}>
      <header>
        <h1>PDF Merger &amp; Watermarker</h1>
        <p className="sub">
          Upload multiple PDFs, merge them into one, optionally add a text or image watermark,
          then download. Everything runs in your browser.
        </p>
      </header>

      <main className="grid">
        <MergePanel
          files={state.pdfQueue}
          watermark={state.watermark}
          processing={state.processing}
          isDragging={state.drag.pdfQueue}
          onFilesAdded={workspace.addPdfFiles}
          onDragChange={workspace.setPdfDragging}
          onRemoveFile={workspace.removePdfFile}
          onMoveFile={workspace.movePdfFile}
          onClearFiles={workspace.clearPdfFiles}
          onWatermarkChange={workspace.changeWatermark}
          onGenerate={workspace.generateMergedPdf}
        />

        <PdfPreview
          url={state.processing.resultUrl}
          actionLabel={mergeActionLabel}
          downloadName="merged-watermarked.pdf"
        />

        <ImageConverterPanel
          converter={state.converter}
          isDragging={state.drag.converter}
          onImagesAdded={workspace.addConvertImages}
          onDragChange={workspace.setConverterDragging}
          onRemoveImage={workspace.removeConvertImage}
          onClearImages={workspace.clearConvertImages}
          onPageSizeChange={workspace.changePageSize}
          onConvert={workspace.convertImages}
          onSendToMerge={workspace.sendConvertedToMerge}
        />
      </main>
      </div>
    </div>
  )
}
