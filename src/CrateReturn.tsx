import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { WarehouseSummary, WarehouseView } from './phone'
import { WarehouseInventory } from './Warehouses'
import './return.css'

export function ReturnCrate({ name, blocked, error, confirm, onExit }: {
  name: string
  blocked: boolean
  error?: string
  confirm: () => void
  onExit?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])

  return (
    <dialog className="crate-return ledger-dialog" ref={dialog} aria-labelledby="return-title"
      onCancel={event => event.preventDefault()}>
      <h2 id="return-title">Please hand the crate (phone) back to <bdi>{name}</bdi>!</h2>
      {error && <p className="notice" role="alert">{error}</p>}
      <button disabled={blocked} onClick={confirm}>Confirm</button>
      {onExit && <button className="return-exit" onClick={onExit}>Back to developer room</button>}
    </dialog>
  )
}

export function ReturnedWarehouse({ name, summary, stock }: {
  name: string
  summary: WarehouseSummary
  stock: WarehouseView
}) {
  const [highlights, setHighlights] = useState(summary.highlights)
  useEffect(() => {
    if (!highlights) return
    const timer = window.setTimeout(() => setHighlights(undefined), highlights.durationMs)
    return () => window.clearTimeout(timer)
  }, [highlights])
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])

  return (
    <article className="warehouse-summary ledger" aria-labelledby="warehouse-title">
      <h2 id="warehouse-title"><bdi>{name}</bdi>’s Warehouse</h2>
      <WarehouseInventory stock={stock} highlights={highlights} />
      <p role="status">{summary.remaining === 0 ? 'All inspections complete.'
        : summary.remaining === 1 ? '1 inspection remaining' : summary.remaining + ' inspections remaining'}</p>
    </article>
  )
}
