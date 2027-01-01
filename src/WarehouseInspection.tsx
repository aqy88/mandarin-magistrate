import { useLayoutEffect, useRef } from 'react'
import type { GoodId } from './goods'
import { Stock } from './StockCards'
import './bribe.css'

type Props = {
  merchant: string
  cards: GoodId[]
  blocked: boolean
  close: () => void
  error?: string
}

export function WarehouseInspection({ merchant, cards, blocked, close, error }: Props) {
  const panel = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { panel.current?.showModal() }, [])
  return <dialog ref={panel} className="ledger-dialog shared-stock" aria-labelledby="shared-title"
    onCancel={e => { e.preventDefault(); if (!blocked) close() }}>
    <div className="ledger bribe-stock">
      <h2 id="shared-title"><bdi>{merchant}</bdi>’s Warehouse</h2>
      <div className="ledger-page">
        <div className="stock-grid"><Stock cards={cards} /></div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button disabled={blocked} onClick={close}>Close</button>
    </div>
  </dialog>
}
