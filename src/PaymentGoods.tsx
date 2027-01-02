import { Silver } from './Silver'
import type { ReactNode } from 'react'
import { countGoods } from './cardArt'
import { goods, type GoodId } from './goods'
import { Stack } from './StockCards'
import './payment.css'

type Props = {
  stock: GoodId[]
  selected: GoodId[]
  blocked: boolean
  stopAdding?: boolean
  showContraband: boolean
  onAdd: (id: GoodId) => void
  onRemove: (id: GoodId) => void
  empty?: ReactNode
}

export function PaymentGoods({ stock, selected, blocked, stopAdding, showContraband, onAdd, onRemove, empty }: Props) {
  const held = countGoods(stock)
  const quantities = countGoods(selected)
  return (
    <div className="ledger-page" role="region" aria-label="Payment goods" tabIndex={0}>
      {!stock.length && empty}
      {goods.map(({ id, name, value, category }) => {
        const count = held.get(id)
        if (!count || (category === 'contraband' && !showContraband)) return null
        const quantity = quantities.get(id) ?? 0
        return <div className="payment-good" key={id}>
          <Stack good={id} label={name} count={count} />
          <div>{name}<small><Silver amount={value} /> each</small></div>
          <div className="quantity">
            <button aria-label={'Remove ' + name} disabled={blocked || !quantity} onClick={() => onRemove(id)}>−</button>
            <span>{quantity}</span>
            <button aria-label={'Add ' + name} disabled={blocked || quantity >= count || stopAdding}
              onClick={() => onAdd(id)}>+</button>
          </div>
        </div>
      })}
    </div>
  )
}
