/** Numbered list of { id, file }. Pass `onMove` to show reorder arrows. */
export default function FileList({ items, label, onRemove, onMove, onClear }) {
  if (items.length === 0) return null
  return (
    <div className="filelist">
      <div className="filelist-head">
        <span>{label}</span>
        <button className="link" onClick={onClear}>Clear all</button>
      </div>
      <ul>
        {items.map(({ id, file }, i) => (
          <li key={id}>
            <span className="num">{i + 1}</span>
            <span className="fname" title={file.name}>{file.name}</span>
            <span className="controls">
              {onMove && <>
                <button onClick={() => onMove(i, -1)} disabled={i === 0} title="Move up">↑</button>
                <button onClick={() => onMove(i, 1)} disabled={i === items.length - 1} title="Move down">↓</button>
              </>}
              <button onClick={() => onRemove(id)} title="Remove">✕</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
