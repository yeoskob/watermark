import type {
  WatermarkConfig,
  WatermarkLayout,
} from './editorReducer'

interface WatermarkControlsProps {
  readonly watermark: WatermarkConfig
  readonly onChange: (changes: Partial<WatermarkConfig>) => void
}

export function WatermarkControls({ watermark, onChange }: WatermarkControlsProps) {
  return (
    <>
      <h2>
        2 · Watermark
        <label className="toggle">
          <input
            type="checkbox"
            checked={watermark.enabled}
            onChange={(event) => onChange({ enabled: event.currentTarget.checked })}
          />
          <span>{watermark.enabled ? 'On' : 'Off'}</span>
        </label>
      </h2>

      {watermark.enabled && (
        <>
          <div className="tabs" aria-label="Watermark type">
            <button
              type="button"
              className={watermark.type === 'text' ? 'active' : ''}
              aria-pressed={watermark.type === 'text'}
              onClick={() => onChange({ type: 'text' })}
            >
              Text
            </button>
            <button
              type="button"
              className={watermark.type === 'image' ? 'active' : ''}
              aria-pressed={watermark.type === 'image'}
              onClick={() => onChange({ type: 'image' })}
            >
              Image
            </button>
          </div>

          {watermark.type === 'text' ? (
            <div key="text-watermark-fields">
              <label>
                Text
                <input
                  type="text"
                  value={watermark.text}
                  onChange={(event) => onChange({ text: event.currentTarget.value })}
                />
              </label>
              <div className="row">
                <label>
                  Font size: {watermark.fontSize}px
                  <input
                    type="range"
                    min="12"
                    max="160"
                    value={watermark.fontSize}
                    onChange={(event) => onChange({ fontSize: Number(event.currentTarget.value) })}
                  />
                </label>
                <label>
                  Color
                  <input
                    type="color"
                    value={watermark.color}
                    onChange={(event) => onChange({ color: event.currentTarget.value })}
                  />
                </label>
              </div>
            </div>
          ) : (
            <div key="image-watermark-fields">
              <label>
                Watermark image (PNG or JPG)
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(event) => onChange({ imageFile: event.currentTarget.files?.[0] ?? null })}
                />
              </label>
              {watermark.imageFile && <p className="hint">Selected: {watermark.imageFile.name}</p>}
              <label>
                Size: {Math.round(watermark.imageScale * 100)}% of page width
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={watermark.imageScale}
                  onChange={(event) => onChange({ imageScale: Number(event.currentTarget.value) })}
                />
              </label>
            </div>
          )}

          <div className="row">
            <label>
              Opacity: {Math.round(watermark.opacity * 100)}%
              <input
                type="range"
                min="0.05"
                max="1"
                step="0.05"
                value={watermark.opacity}
                onChange={(event) => onChange({ opacity: Number(event.currentTarget.value) })}
              />
            </label>
            <label>
              Rotation: {watermark.rotation}°
              <input
                type="range"
                min="0"
                max="360"
                value={watermark.rotation}
                onChange={(event) => onChange({ rotation: Number(event.currentTarget.value) })}
              />
            </label>
          </div>

          <label>
            Layout
            <select
              value={watermark.layout}
              onChange={(event) => onChange({ layout: event.currentTarget.value as WatermarkLayout })}
            >
              <option value="diagonal">Single (centered / diagonal)</option>
              <option value="center">Single (centered)</option>
              <option value="tile">Tiled (repeat across page)</option>
            </select>
          </label>
        </>
      )}
    </>
  )
}
