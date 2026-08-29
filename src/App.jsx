import { useState } from 'react'
import MergePanel from './features/merge/MergePanel'
import ConvertPanel from './features/convert/ConvertPanel'
import AnnotatePanel from './features/annotate/AnnotatePanel'
import { withId } from './shared/files'

const TABS = [
  ['merge', 'Merge & Watermark'],
  ['annotate', 'Edit & Annotate'],
]

export default function App() {
  const [view, setView] = useState('merge')
  // Lifted here because Convert hands its output to Merge.
  const [pdfFiles, setPdfFiles] = useState([])

  return (
    <div className="app">
      <header>
        <h1>PDF Toolkit</h1>
        <p className="sub">Merge, watermark, convert and annotate PDFs. Everything runs in your browser — nothing is uploaded.</p>
      </header>

      <div className="tabs topnav">
        {TABS.map(([key, label]) => (
          <button key={key} className={view === key ? 'active' : ''} onClick={() => setView(key)}>{label}</button>
        ))}
      </div>

      {view === 'annotate' ? <AnnotatePanel /> : (
        <div className="grid">
          <MergePanel files={pdfFiles} setFiles={setPdfFiles} />
          <ConvertPanel onAddToMerge={(file) => setPdfFiles((prev) => [...prev, withId(file)])} />
        </div>
      )}
    </div>
  )
}
