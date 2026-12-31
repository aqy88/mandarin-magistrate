import { countGoods, image } from './cardArt'
import { goods, type GoodId } from './goods'
import './stock.css'

export function Stack({ good, label, count, recent }: { good: GoodId | 'back'; label: string; count: number; recent?: number }) {
  return (
    <div className="stock-card">
      <img src={image(good)} alt={label} draggable={false} />
      <b>×{count}</b>
      {recent && <span className="stock-new">{recent} NEW</span>}
    </div>
  )
}

export function Stock({ cards, recent }: { cards: GoodId[]; recent?: GoodId[] }) {
  const counts = countGoods(cards)
  const arrivals = countGoods(recent ?? [])
  return goods.map(({ id, name }) => {
    const count = counts.get(id)
    return count && <Stack key={id} good={id} label={name} count={count} recent={arrivals.get(id)} />
  })
}
