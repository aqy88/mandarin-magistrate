import { useLayoutEffect, useState } from 'react'
import { countGoods } from './cardArt'
import { goods, type GoodId } from './goods'
import { quotePayment } from './payment'
import type { DebtView, PaymentRequest, PhoneView } from './phone'
import { Stack } from './StockCards'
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
    <h2>Return to <bdi>{name(merchantId)}</bdi></h2>
    <p>Hand the phone back to settle the remaining {due} silver.</p>
    <button onClick={() => setReady(true)}>Review Payment</button>
  </article>

  const warehouse = view.warehouses.find(w => w.playerId === payerId)!
  const stock = [...warehouse.faceUp, ...(warehouse.ownHidden ?? [])]
  const held = countGoods(stock)
  const quantities = countGoods(selected)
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
        <span>Owed<b>{amount} silver</b></span>
        <span>Applied<b>{silver} silver</b></span>
        <span>Due<b>{due} silver</b></span>
      </div>
      <div className="ledger-page" role="region" aria-label="Payment goods" tabIndex={0}>
        {!stock.length && notice}
        {goods.map(({ id, name, value, category }) => {
          const count = held.get(id)
          if (!count || (category === 'contraband' && !quote.showContraband)) return null
          const quantity = quantities.get(id) ?? 0
          return <div className="payment-good" key={id}>
            <Stack good={id} label={name} count={count} />
            <div>{name}<small>{value} silver each</small></div>
            <div className="quantity">
              <button aria-label={'Remove ' + name} disabled={blocked || !quantity} onClick={() => remove(id)}>−</button>
              <span>{quantity}</span>
              <button aria-label={'Add ' + name} disabled={blocked || quantity === count || quote.canPay}
                onClick={() => setSelected([...selected, id])}>+</button>
            </div>
          </div>
        })}
      </div>
      {stock.length > 0 && <div className="payment-totals" aria-live="polite">
        <p>Selected <b>{quote.value} silver</b></p>
        {!notice && <p>Outstanding <b>{quote.outstanding} silver</b></p>}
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
