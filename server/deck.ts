import { randomUUID } from 'node:crypto'
import { copiesFor, goods, type GoodId } from '../src/goods.ts'
import type { TableSize } from '../src/tableSize'

export type Card = { readonly id: string; readonly good: GoodId }

// Opaque IDs keep the good and original position out of card references.
export function buildDeck(capacity: TableSize): Card[] {
  return goods.flatMap(good => Array.from({ length: copiesFor(good, capacity) },
    () => ({ id: randomUUID(), good: good.id })))
}

export function inspectDeck(cards: readonly Card[]) {
  const counts = new Map<GoodId, number>()
  for (const card of cards) counts.set(card.good, (counts.get(card.good) ?? 0) + 1)
  return {
    total: cards.length,
    unique: new Set(cards.map(card => card.id)).size,
    counts: goods.map(good => ({ good: good.id, count: counts.get(good.id) ?? 0 })),
  }
}
