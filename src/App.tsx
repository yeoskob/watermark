import { PdfPreview } from './components/PdfPreview'
import { ImageConverterPanel } from './features/pdf-editor/ImageConverterPanel'
import { MergePanel } from './features/pdf-editor/MergePanel'
import { usePdfWorkspace } from './features/pdf-editor/usePdfWorkspace'

export default function App() {
  const workspace = usePdfWorkspace()
  const { state } = workspace
  const mergeActionLabel = state.watermark.enabled ? 'Merge & watermark' : 'Merge PDFs'

  return (
    <div className="app">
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
  )
}
