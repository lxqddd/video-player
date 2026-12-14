export function DropVeil() {
  return (
    <div className="drop-veil" aria-hidden="true">
      <div className="drop-frame">
        <span className="drop-kicker">
          <span className="amber-dot" />
          INCOMING
        </span>
        <p>
          Drop to add to the <em>archive.</em>
        </p>
        <span className="drop-sub">FOLDERS BECOME PART OF THE INDEX</span>
      </div>
    </div>
  )
}
