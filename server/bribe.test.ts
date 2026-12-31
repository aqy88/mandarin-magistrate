import type { PhaseRequest } from '../src/phone'
import { expect, it } from 'vitest'
import { quoteBribe } from '../src/bribe'
import { tableSizes } from '../src/tableSize'
import { createDeveloperRoom } from './developer'

it('itemizes the mixed bribe by printed value and allows contraband first', () => {
  const selected = ['salt', 'tea', 'silk', 'tea'] as const
  expect(quoteBribe(50, '3', [...selected], [...selected])).toEqual({
    silver: 3,
    items: [
      { id: 'tea', name: 'Tea', count: 2, value: 2, subtotal: 4 },
      { id: 'silk', name: 'Silk', count: 1, value: 4, subtotal: 4 },
      { id: 'salt', name: 'Salt', count: 1, value: 6, subtotal: 6 },
    ],
    total: 17,
  })
  expect(quoteBribe(0, '', ['tea', 'salt'], ['salt']).total).toBe(6)
  expect(quoteBribe(0, '', [], []).total).toBe(0)
  expect(quoteBribe(50, '50', [], []).total).toBe(50)
  expect(quoteBribe(0, '1', [], [])).toHaveProperty('error')
  expect(quoteBribe(50, '', ['tea'], ['tea', 'tea'])).toHaveProperty('error')
  expect(quoteBribe(50, '', ['silk'], ['tea'])).toHaveProperty('error')
  expect(quoteBribe(50, '', ['tea'], ['fake' as never])).toHaveProperty('error')
})

it.each(['0', '00', '-1', '1.5', '2.0', '+1', '1e1', ' 2', '4 ', '1,2', '51', '9'.repeat(50)])(
  'rejects invalid silver input %j without producing a misleading total', amount => {
    const quote = quoteBribe(50, amount, ['tea'], ['tea'])
    expect(quote.error).toBeTruthy()
    expect(quote.total).toBeUndefined()
  })

it.each(tableSizes)('admits a bribe once, protects hidden goods and reserves the official at %i seats', capacity => {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity })
  const table = control({ type: 'sampleInspection', sample: 'bribe' })
  if ('error' in table) throw new Error(table.error)
  const seat = table.seat
  const before = table.phone!
  const { gameId, round, playerId, inspectorId } = before
  const request = { gameId, round, merchantId: playerId, inspectorId: inspectorId!, type: 'decide', decision: 'bribe' } as const
  expect(before.warehouses[seat].faceUp).toEqual(['silk'])
  const discard = table.deal!.discard
  for (let attempt = 0; attempt < 2; attempt++) {
    expect(control({ type: 'phase', request })).toHaveProperty('phone.inspection', { state: 'bribe' })
    const after = table.phone!
    expect(after.hand).toEqual(before.hand.slice(3))
    expect(after.warehouses[seat]).toEqual({ playerId, faceUp: ['silk', 'tea', 'tea'], hiddenCount: 1, ownHidden: ['salt'] })
    expect(after.balances).toEqual(before.balances)
    expect(table.deck.unique).toBe(capacity === 3 ? 156 : 204)
    expect(table.deal!.discard).toBe(discard)
  }
  for (const unsupported of [
    { ...request, type: 'return' }, { ...request, type: 'pay', goods: ['salt'] },
    { ...request, decision: 'pass' }, { ...request, type: 'settle' },
  ] satisfies PhaseRequest[]) {
    expect(control({ type: 'phase', request: unsupported })).toHaveProperty('error')
  }
  for (let other = 0; other < capacity; other++) {
    if (other === seat) continue
    control({ type: 'view', seat: other })
    const view = table.phone!
    expect(view.warehouses[seat]).toEqual({ playerId, faceUp: ['silk', 'tea', 'tea'], hiddenCount: 1 })
    expect(view.balances).toEqual(before.balances)
    if (view.claims) {
      expect(view.claims.find(c => c.playerId === playerId)?.complete).toBe(false)
      expect(view.inspection).toBeUndefined()
    } else expect(view.inspection?.state).toBe(view.inspectorId === inspectorId ? 'busy' : 'available')
  }
})
