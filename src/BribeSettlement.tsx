import { Silver } from './Silver'
import { useLayoutEffect, useRef, useState } from 'react'
import { quoteBribe } from './bribe'
import type { GoodId } from './goods'
import type { WarehouseView } from './phone'
import { PaymentGoods } from './PaymentGoods'
import './bribe.css'

type Props = {
  merchant: string
  recipient: string
  warehouse: WarehouseView
  balance: number
  blocked: boolean
  ready: boolean
  sharing: boolean
  onShare: () => void
  onReady: () => void
  onSettle: (amount: string, goods: GoodId[], noPayment: boolean) => void
}

export function BribeSettlement({ merchant, recipient, warehouse, balance, blocked, ready, sharing, onShare, onReady, onSettle }: Props) {
  const [amount, setAmount] = useState('')
  const [selected, setSelected] = useState<GoodId[]>([])
  const [panel, setPanel] = useState<'confirm' | 'empty' | 'goods'>()
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (panel) dialog.current?.showModal()
  }, [panel])
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [ready])

  // Keep the merchant's private holdings off screen during the handoff and on reload.
  if (!ready) return <article className="payment-panel ledger">
    <h2>Return phone (crate) to <bdi>{merchant}</bdi></h2>
    <p>All goods admitted. <bdi>{merchant}</bdi> can now settle the bribe with <bdi>{recipient}</bdi>.</p>
    <button disabled={blocked} onClick={onReady}>Settle Bribe</button>
  </article>

  const stock = [...warehouse.faceUp, ...(warehouse.ownHidden ?? [])]
  const quote = quoteBribe(balance, amount, stock, selected)
  function submit(noPayment: boolean) {
    dialog.current?.close()
    onSettle(amount, selected, noPayment)
  }

  return (
    <article className="payment-panel payment-form ledger bribe-form">
      <h2>Settle Bribe</h2>
      <p>To <bdi>{recipient}</bdi></p>
      <label className="bribe-coins">
        <span>Silver <small><Silver amount={balance} /> available</small></span>
        <input aria-label="Silver" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
          disabled={blocked} value={amount} onChange={event => setAmount(event.target.value)}
          aria-invalid={!!quote.error} aria-describedby={quote.error ? 'bribe-error' : undefined} />
      </label>
      {quote.error && <p id="bribe-error" role="alert">{quote.error}</p>}
      <PaymentGoods stock={stock} selected={selected} blocked={blocked} showContraband
        onAdd={id => setSelected([...selected, id])}
        onRemove={id => setSelected(selected.filter((_, i) => i !== selected.lastIndexOf(id)))} />
      <div className="bribe-total">
        Total Bribe Value <span aria-live="polite">{quote.total === undefined ? '—' : <Silver amount={quote.total} />}</span>
      </div>
      <div className="ledger-actions bribe-actions">
        <button aria-haspopup="dialog" disabled={blocked || sharing} onClick={() => setPanel('goods')}>
          {sharing ? 'Warehouse Shared' : 'Warehouse Inspection'}
        </button>
        <button aria-haspopup="dialog" disabled={blocked || !!quote.error}
          onClick={() => setPanel(quote.total === 0 ? 'empty' : 'confirm')}>
          {quote.total === 0 ? 'No Payment' : 'Pay Bribe'}
        </button>
      </div>
      {panel && <dialog ref={dialog} className="ledger-dialog" aria-labelledby="bribe-title"
        onClose={() => setPanel(undefined)}>
        {panel === 'goods' ? <div className="ledger bribe-share">
          <h2 id="bribe-title">Warehouse Inspection</h2>
          <p>Show your entire warehouse, including face-down goods, on <bdi>{recipient}</bdi>’s phone?</p>
          <button disabled={blocked || sharing} onClick={() => { dialog.current?.close(); onShare() }}>Reveal Warehouse</button>
          <button onClick={() => dialog.current?.close()}>Back</button>
        </div> : panel === 'empty' ? <div className="ledger bribe-empty">
          <h2 id="bribe-title">No Payment</h2>
          <p>Finish without giving <bdi>{recipient}</bdi> any silver or goods?</p>
          <div className="ledger-actions">
            <button onClick={() => dialog.current?.close()}>Back</button>
            <button disabled={blocked || quote.total !== 0} onClick={() => submit(true)}>No Payment</button>
          </div>
        </div> : quote.items && <div className="ledger bribe-details">
          <h2 id="bribe-title">Confirm Bribe</h2>
          <p>To <bdi>{recipient}</bdi></p>
          <div className="ledger-page">
            <p><span>Coins</span><span><Silver amount={quote.silver} /></span></p>
            {quote.items.map(item => <p key={item.id}>
              <span>{item.name} · {item.count} × {item.value}</span>
              <span><Silver amount={item.subtotal} /></span>
            </p>)}
            <p><span>Total</span><span><Silver amount={quote.total} /></span></p>
          </div>
          <button disabled={blocked || quote.total === 0} onClick={() => submit(false)}>Confirm Payment</button>
          <button onClick={() => dialog.current?.close()}>Back</button>
        </div>}
      </dialog>}
    </article>
  )
}
