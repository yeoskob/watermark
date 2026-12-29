import { createElement, useEffect, useRef, useState } from 'react'
import '@google/model-viewer'
import type { ModelViewerElement } from '@google/model-viewer'

export default function ModelSample() {
  const viewer = useRef<ModelViewerElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [rotating, setRotating] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = viewer.current
    if (!element) return
    const onLoad = () => setStatus('ready')
    const onError = () => setStatus('error')
    element.addEventListener('load', onLoad)
    element.addEventListener('error', onError)
    if (element.loaded) setStatus('ready')
    return () => {
      element.removeEventListener('load', onLoad)
      element.removeEventListener('error', onError)
    }
  }, [attempt])

  function resetView() {
    if (!viewer.current) return
    viewer.current.cameraOrbit = '35deg 70deg auto'
    viewer.current.cameraTarget = 'auto auto auto'
    viewer.current.fieldOfView = '30deg'
    viewer.current.resetTurntableRotation()
    setRotating(false)
  }

  return (
    <main>
      <header>
        <h1>3D model sample</h1>
        <p className="sub">A little duck, from every angle. Drag to orbit and scroll or pinch to zoom.</p>
      </header>
      <section className="panel model-panel" aria-label="Interactive 3D model viewer">
        <div className="model-toolbar">
          <div><strong>Rubber duck</strong><span className="model-meta">GLB · 118 KB</span></div>
          <div className="model-actions">
            <button type="button" disabled={status !== 'ready'} aria-pressed={rotating} onClick={() => setRotating(!rotating)}>
              {rotating ? 'Pause rotation' : 'Auto-rotate'}
            </button>
            <button type="button" disabled={status !== 'ready'} onClick={resetView}>Reset view</button>
          </div>
        </div>
        <div className="model-stage">
          {createElement('model-viewer', {
            key: attempt,
            ref: viewer,
            src: `${import.meta.env.BASE_URL}models/Duck.glb`,
            alt: 'A yellow rubber duck with an orange beak. Use arrow keys or drag to rotate, and scroll or pinch to zoom.',
            'camera-controls': true,
            'auto-rotate': rotating ? true : undefined,
            'camera-orbit': '35deg 70deg auto',
            'shadow-intensity': '1',
            'touch-action': 'pan-y',
            loading: 'eager',
          })}
          {status === 'loading' && <p className="model-status" role="status">Loading model…</p>}
          {status === 'error' && <div className="model-status" role="alert">
            <p>Unable to display the model. Check that WebGL is enabled in your browser.</p>
            <button type="button" onClick={() => { setStatus('loading'); setAttempt(attempt + 1) }}>Try again</button>
          </div>}
        </div>
        <footer className="model-footer">
          <span>Drag to rotate · Scroll to zoom · Arrow keys to orbit</span>
          <span>Duck © 2006 Sony · <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Duck" target="_blank" rel="noreferrer">Model source</a> · <a href={`${import.meta.env.BASE_URL}models/SCEA.txt`} target="_blank" rel="noreferrer">License</a></span>
        </footer>
      </section>
    </main>
  )
}
