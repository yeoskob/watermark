interface PdfPreviewProps {
  readonly url: string | null
  readonly actionLabel: string
  readonly downloadName: string
}

export function PdfPreview({ url, actionLabel, downloadName }: PdfPreviewProps) {
  return (
    <section className="panel">
      <h2>Preview</h2>
      {url ? (
        <>
          <a className="primary download" href={url} download={downloadName}>⬇ Download PDF</a>
          <iframe title="PDF preview" src={url} className="preview" />
        </>
      ) : (
        <div className="placeholder">
          The merged PDF will appear here after you click <strong>{actionLabel}</strong>.
        </div>
      )}
    </section>
  )
}
