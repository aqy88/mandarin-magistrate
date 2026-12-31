import { goods, type GoodId } from './goods'
import type { WarehouseView } from './phone'

const values = new Map(goods.map(g => [g.id, g.value]))
const worth = (cards: GoodId[]) => cards.reduce((sum, id) => sum + values.get(id)!, 0)

// Only use the cards in this phone's view. An unknown subtotal stays unknown.
export function warehouseValues(stock: WarehouseView) {
  const faceUp = worth(stock.faceUp)
  const faceDown = stock.ownHidden && worth(stock.ownHidden)
  const partial = faceDown === undefined && stock.hiddenCount > 0
  return { faceUp, faceDown, total: partial ? faceUp + '+' : String(faceUp + (faceDown ?? 0)) }
}
