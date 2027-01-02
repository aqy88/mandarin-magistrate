import { countGoods, image } from './cardArt'
import { goods, type GoodId } from './goods'
import './stock.css'

export function Stack({ good, label, count }: { good: GoodId | 'back'; label: string; count: number }) {
  return (
    <div className="stock-card">
      <img src={image(good)} alt={label} draggable={false} />
      <b>×{count}</b>
    </div>
  )
}

export function Stock({ cards }: { cards: GoodId[] }) {
  const counts = countGoods(cards)
  return goods.map(({ id, name }) => {
    const count = counts.get(id)
    return count && <Stack key={id} good={id} label={name} count={count} />
  })
}
