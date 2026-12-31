import { expect, it } from 'vitest'
import { warehouseValues } from '../src/warehouseValues'

it('sums printed goods values on both sides for the owner', () => {
  expect(warehouseValues({ playerId: 'andy', faceUp: ['tea', 'tea', 'silk'], hiddenCount: 2, ownHidden: ['tea', 'opium'] }))
    .toEqual({ faceUp: 8, faceDown: 9, total: '17' })
})

it('adds a plus only for concealed cards, even when all goods are hidden', () => {
  expect(warehouseValues({ playerId: 'andy', faceUp: [], hiddenCount: 1 })).toEqual({ faceUp: 0, faceDown: undefined, total: '0+' })
  expect(warehouseValues({ playerId: 'andy', faceUp: ['porcelain'], hiddenCount: 2 }).total).toBe('3+')
  expect(warehouseValues({ playerId: 'andy', faceUp: ['porcelain'], hiddenCount: 0 }).total).toBe('3')
  expect(warehouseValues({ playerId: 'andy', faceUp: [], hiddenCount: 0 }).total).toBe('0')
})
