import { goods, type GoodId } from './goods.ts'

// Both phone and server evaluate the same ordered selection. A card can put
// the value over the debt, but no more cards may be taken after that point.
export function quotePayment(stock: GoodId[], selected: GoodId[], due: number) {
  if (!Array.isArray(selected) || selected.length > stock.length) return
  const remaining = [...stock]
  const legal = (id: GoodId) => goods.some(g => g.id === id && g.category === 'legal')
  let value = 0
  for (const id of selected) {
    const index = remaining.indexOf(id)
    if (index < 0 || value >= due || (!legal(id) && remaining.some(legal))) return
    remaining.splice(index, 1)
    value += goods.find(g => g.id === id)!.value
  }
  const outstanding = Math.max(0, due - value)
  const exhausted = remaining.length === 0
  return {
    value, outstanding, canPay: !outstanding || exhausted,
    forgiven: exhausted ? outstanding : 0,
    showContraband: !remaining.some(legal) && (outstanding > 0 || selected.some(id => !legal(id))),
  }
}
