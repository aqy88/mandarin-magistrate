import type { GoodId } from './goods'

const art = import.meta.glob('../assets/mobile/*.webp', { eager: true, import: 'default' }) as Record<string, string>
export const image = (key: string) => art['../assets/mobile/' + key + '.webp']

export function countGoods(cards: GoodId[]) {
  const counts = new Map<GoodId, number>()
  for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1)
  return counts
}
