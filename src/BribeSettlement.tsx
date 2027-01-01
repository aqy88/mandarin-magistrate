import { useLayoutEffect, useRef, useState } from 'react'
import { quoteBribe } from './bribe'
import type { GoodId } from './goods'
import type { WarehouseView } from './phone'
import { Stock } from './StockCards'
import { PaymentGoods } from './PaymentGoods'
import './bribe.css'

type Props = {
  merchant: string
  recipient: string
  warehouse: WarehouseView
  balance: number
  blocked: boolean
  ready: boolean
  onReady: () => void
  onSettle: (amount: string, goods: GoodId[], noPayment: boolean) => void
}

export function BribeSettlement({ merchant, recipient, warehouse, balance, blocked, ready, onReady, onSettle }: Props) {
  const [amount, setAmount] = useState('')
  const [selected, setSelected] = useState<GoodId[]>([])
  const [panel, setPanel] = useState<'total' | 'confirm' | 'empty' | 'goods'>()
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
        <span>Silver <small>{balance} available</small></span>
        <input aria-label="Silver" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
          disabled={blocked} value={amount} onChange={event => setAmount(event.target.value)}
          aria-invalid={!!quote.error} aria-describedby={quote.error ? 'bribe-error' : undefined} />
      </label>
      {quote.error && <p id="bribe-error" role="alert">{quote.error}</p>}
      <PaymentGoods stock={stock} selected={selected} blocked={blocked} showContraband
        onAdd={id => setSelected([...selected, id])}
        onRemove={id => setSelected(selected.filter((_, i) => i !== selected.lastIndexOf(id)))} />
      <button className="bribe-total" aria-haspopup="dialog" disabled={blocked || !!quote.error}
        onClick={() => setPanel('total')}>
        Total Bribe Value <span aria-live="polite">{quote.error ? '—' : quote.total + ' silver'}</span>
      </button>
      <div className="ledger-actions bribe-actions">
        <button aria-haspopup="dialog" onClick={() => setPanel('goods')}>Reveal Inventory</button>
        <button aria-haspopup="dialog" disabled={blocked || !!quote.error}
          onClick={() => setPanel(quote.total === 0 ? 'empty' : 'confirm')}>
          {quote.total === 0 ? 'No Payment' : 'Pay Bribe'}
        </button>
      </div>
      {panel && <dialog ref={dialog} className="ledger-dialog" aria-labelledby="bribe-title"
        onClose={() => setPanel(undefined)}>
        {panel === 'goods' ? <div className="ledger bribe-stock">
          <h2 id="bribe-title"><bdi>{merchant}</bdi>’s Goods</h2>
          <div className="ledger-page">
            <div className="stock-grid"><Stock cards={stock} /></div>
          </div>
          <button onClick={() => dialog.current?.close()}>Hide Goods</button>
        </div> : panel === 'empty' ? <div className="ledger bribe-empty">
          <h2 id="bribe-title">No Payment</h2>
          <p>Finish without giving <bdi>{recipient}</bdi> any silver or goods?</p>
          <div className="ledger-actions">
            <button onClick={() => dialog.current?.close()}>Back</button>
            <button disabled={blocked || quote.total !== 0} onClick={() => submit(true)}>No Payment</button>
          </div>
        </div> : quote.items && <div className="ledger bribe-details">
          <h2 id="bribe-title">{panel === 'confirm' ? 'Confirm Bribe' : 'Total Bribe Value'}</h2>
          <p>To <bdi>{recipient}</bdi></p>
          <div className="ledger-page">
            <p><span>Coins</span><span>{quote.silver} silver</span></p>
            {quote.items.map(item => <p key={item.id}>
              <span>{item.name} · {item.count} × {item.value}</span>
              <span>{item.subtotal} silver</span>
            </p>)}
            <p><span>Total</span><span>{quote.total} silver</span></p>
          </div>
          <button onClick={() => dialog.current?.close()}>Back</button>
          {panel === 'confirm' && <button disabled={blocked || quote.total === 0} onClick={() => submit(false)}>Confirm Payment</button>}
        </div>}
      </dialog>}
    </article>
  )
}
