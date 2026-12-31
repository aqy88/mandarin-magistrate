import { goods, type GoodId } from './goods.ts'

export function quoteBribe(balance: number, amount: string, stock: GoodId[], selected: GoodId[]) {
  // Blank omits coins. Never round, clamp or silently strip a pasted sign or fraction.
  if (!Array.isArray(selected) || selected.length > stock.length) {
    return { error: 'Check your warehouse quantities.' } as const
  }
  if (typeof amount !== 'string' || (amount !== '' && (!/^[0-9]+$/.test(amount) || Number(amount) < 1))) {
    return { error: 'Enter a positive whole number or leave blank.' } as const
  }
  const silver = Number(amount)
  if (!Number.isSafeInteger(silver) || silver > balance) {
    return { error: 'You have only ' + balance + ' silver.' } as const
  }
  const counts = new Map<GoodId, number>()
  for (const id of selected) counts.set(id, (counts.get(id) ?? 0) + 1)
  const items = goods.flatMap(({ id, name, value }) => {
    const count = counts.get(id)
    return count ? [{ id, name, count, value, subtotal: count * value }] : []
  })
  if (items.length !== counts.size || items.some(item => item.count > stock.filter(id => id === item.id).length)) {
    return { error: 'Check your warehouse quantities.' } as const
  }
  return { silver, items, total: items.reduce((sum, item) => sum + item.subtotal, silver) }
}
