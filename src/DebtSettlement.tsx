import { Silver } from './Silver'
import { useLayoutEffect, useState } from 'react'
import { countGoods } from './cardArt'
import { goods, type GoodId } from './goods'
import { quotePayment } from './payment'
import type { DebtView, PaymentRequest, PhoneView } from './phone'
import { PaymentGoods } from './PaymentGoods'
import './payment.css'

type Props = {
  debt: DebtView
  view: PhoneView
  blocked: boolean
  name: (id: string) => string
  onPhase: (request: PaymentRequest) => void
}

export function DebtSettlement({ debt, view, blocked, name, onPhase }: Props) {
  const { payerId, merchantId, inspectorId, silver, amount } = debt
  const fine = payerId === merchantId
  const due = amount - silver
  const [ready, setReady] = useState(!fine)
  const [selected, setSelected] = useState<GoodId[]>([])
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])

  if (view.playerId !== payerId) {
    return <article className="payment-panel ledger" role="status">
      <h2>Awaiting Payment</h2>
      <p><bdi>{name(payerId)}</bdi> must settle the remaining {due} silver on their phone.</p>
    </article>
  }

  // The inspector is still holding the merchant's phone. Keep inventory off
  // screen until the merchant takes it back, including after a reload.
  if (!ready) return <article className="payment-panel ledger">
    <h2>Return phone (crate) to <bdi>{name(merchantId)}</bdi></h2>
    <p><bdi>{name(merchantId)}</bdi> must pay off remaining penalty of <strong>{due} silver</strong>.</p>
    <button onClick={() => setReady(true)}>Review Payment</button>
  </article>

  const warehouse = view.warehouses.find(w => w.playerId === payerId)!
  const stock = [...warehouse.faceUp, ...(warehouse.ownHidden ?? [])]
  const held = countGoods(stock)
  const quote = quotePayment(stock, selected, due)!
  const hasHidden = goods.some(g => g.category === 'contraband' && held.has(g.id))
  const extra = quote.value - due
  const recipient = name(fine ? inspectorId : merchantId)
  const notice = quote.forgiven ? (
    <div className="payment-notice" role="status">
      <strong>Insufficient funds!</strong>{' '}
      Remaining {quote.forgiven} silver {fine ? 'penalty' : 'compensation'} forgiven.
    </div>
  ) : extra > 0 ? (
    <div className="payment-notice" role="status">
      <strong>Overpayment of {extra} silver</strong>{' '}
      <bdi>{recipient}</bdi> keeps goods worth {quote.value} silver. You get no change.
    </div>
  ) : null
  function remove(id: GoodId) {
    const index = selected.lastIndexOf(id)
    // Undoing a legal good also undoes any contraband that depended on it.
    const legal = goods.find(g => g.id === id)!.category === 'legal'
    setSelected(selected.filter((good, i) => i !== index &&
      (!legal || goods.some(g => g.id === good && g.category === 'legal'))))
  }

  return (
    <article className="payment-panel payment-form ledger">
      <h2>{fine ? 'Pay Fine' : 'Pay Compensation'}</h2>
      <p>To <bdi>{recipient}</bdi></p>
      <div className="debt-amounts">
        <span>Owed<b><Silver amount={amount} /></b></span>
        <span>Paid<b><Silver amount={silver} /></b></span>
        <span>Due<b><Silver amount={due} /></b></span>
      </div>
      <PaymentGoods stock={stock} selected={selected} blocked={blocked} stopAdding={quote.canPay}
        showContraband={quote.showContraband} onAdd={id => setSelected([...selected, id])}
        onRemove={remove} empty={notice} />
      {stock.length > 0 && <div className="payment-totals" aria-live="polite">
        <p>Selected <b><Silver amount={quote.value} /></b></p>
        {!notice && <p>Outstanding <b><Silver amount={quote.outstanding} /></b></p>}
        {!quote.canPay && hasHidden && <small>{quote.showContraband
          ? 'Select contraband for the balance.' : 'Use all legal goods before contraband.'}</small>}
      </div>}
      {stock.length > 0 && notice}
      <button disabled={blocked || !quote.canPay} onClick={() => onPhase({
        type: 'pay', gameId: view.gameId, round: view.round, merchantId, inspectorId, goods: selected,
      })}>Confirm Payment</button>
    </article>
  )
}
