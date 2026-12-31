import type { TableSize } from './tableSize'

type Good = {
  id: string
  name: string
  copies: readonly [threePlayers: number, fourToSixPlayers: number]
  value: number
  penalty: number
} & (
  | { category: 'legal'; bonuses: readonly [first: number, second: number] }
  | { category: 'contraband'; bonuses: null }
)

export const goods = [
  { id: 'tea', name: 'Tea', category: 'legal', copies: [48, 48], value: 2, penalty: 2, bonuses: [20, 10] },
  { id: 'camphor', name: 'Camphor', category: 'legal', copies: [36, 36], value: 3, penalty: 2, bonuses: [15, 10] },
  { id: 'porcelain', name: 'Porcelain', category: 'legal', copies: [0, 36], value: 3, penalty: 2, bonuses: [15, 10] },
  { id: 'silk', name: 'Silk', category: 'legal', copies: [24, 24], value: 4, penalty: 2, bonuses: [10, 5] },
  { id: 'salt', name: 'Salt', category: 'contraband', copies: [18, 22], value: 6, penalty: 4, bonuses: null },
  { id: 'opium', name: 'Opium', category: 'contraband', copies: [16, 21], value: 7, penalty: 4, bonuses: null },
  { id: 'guns', name: 'Guns', category: 'contraband', copies: [9, 12], value: 8, penalty: 4, bonuses: null },
  { id: 'christian-literature', name: 'Christian Literature', category: 'contraband', copies: [5, 5], value: 9, penalty: 4, bonuses: null },
] as const satisfies readonly Good[]

export type GoodId = typeof goods[number]['id']

export function copiesFor(good: Good, capacity: TableSize) {
  return good.copies[capacity === 3 ? 0 : 1]
}
