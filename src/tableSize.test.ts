import { expect, it } from 'vitest'
import { isTableSize, tableSizes } from './tableSize'

it('offers each supported table size once, in order', () => {
  expect(tableSizes).toEqual([3, 4, 5, 6])
})

it.each([3, 4, 5, 6])('accepts %i players', count => {
  expect(isTableSize(count)).toBe(true)
})

it.each([2, 7, 3.5, '4', null, NaN])('rejects %j', count => {
  expect(isTableSize(count)).toBe(false)
})
