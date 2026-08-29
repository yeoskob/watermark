/** The watermark form. Owns no state — reads/writes one options object. */
export default function WatermarkFields({ value, onChange }) {
  const set = (key, v) => onChange({ ...value, [key]: v })

  return (
    <>
      <div className="tabs">
        <button className={value.type === 'text' ? 'active' : ''} onClick={() => set('type', 'text')}>Text</button>
        <button className={value.type === 'image' ? 'active' : ''} onClick={() => set('type', 'image')}>Image</button>
      </div>

      {value.type === 'text' ? (
        <>
          <label>Text
            <input type="text" value={value.text} onChange={(e) => set('text', e.target.value)} />
          </label>
          <div className="row">
            <label>Font size: {value.fontSize}px
              <input type="range" min="12" max="160" value={value.fontSize} onChange={(e) => set('fontSize', +e.target.value)} />
            </label>
            <label>Color
              <input type="color" value={value.color} onChange={(e) => set('color', e.target.value)} />
            </label>
          </div>
        </>
      ) : (
        <>
          <label>Watermark image (PNG or JPG)
            <input type="file" accept="image/png,image/jpeg" onChange={(e) => set('image', e.target.files?.[0] || null)} />
          </label>
          {value.image && <p className="hint">Selected: {value.image.name}</p>}
          <label>Size: {Math.round(value.imageScale * 100)}% of page width
            <input type="range" min="0.1" max="1" step="0.05" value={value.imageScale} onChange={(e) => set('imageScale', +e.target.value)} />
          </label>
        </>
      )}

      <div className="row">
        <label>Opacity: {Math.round(value.opacity * 100)}%
          <input type="range" min="0.05" max="1" step="0.05" value={value.opacity} onChange={(e) => set('opacity', +e.target.value)} />
        </label>
        <label>Rotation: {value.rotation}°
          <input type="range" min="0" max="360" value={value.rotation} onChange={(e) => set('rotation', +e.target.value)} />
        </label>
      </div>

      <label>Layout
        <select value={value.layout} onChange={(e) => set('layout', e.target.value)}>
          <option value="diagonal">Single (centered / diagonal)</option>
          <option value="center">Single (centered)</option>
          <option value="tile">Tiled (repeat across page)</option>
        </select>
      </label>
    </>
  )
}
