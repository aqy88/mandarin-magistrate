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

function acceptedBribe(capacity: typeof tableSizes[number] = 6) {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity })
  const table = control({ type: 'sampleInspection', sample: 'bribe' })
  if ('error' in table) throw new Error(table.error)
  const seat = table.seat
  const { gameId, round, playerId, inspectorId } = table.phone!
  const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
  const official = table.room.players.findIndex(p => p.id === inspectorId)
  const view = (index = seat) => {
    control({ type: 'view', seat: index })
    return table.phone!
  }
  const send = (request: PhaseRequest) => control({ type: 'phase', request })
  const pay = { ...crate, type: 'bribe', amount: '3', goods: ['tea', 'tea', 'silk', 'salt'], noPayment: false } satisfies PhaseRequest
  expect(send(pay)).toHaveProperty('error')
  const accept = { ...crate, type: 'decide', decision: 'bribe' } as const
  expect(send(accept)).toHaveProperty('phone.inspection.state', 'bribe')
  return { seat, official, view, send, pay, accept, table }
}

it.each(tableSizes)('delivers a mixed bribe once and releases the assigned official at %i seats', capacity => {
  const { seat, official, view, send, pay, accept, table } = acceptedBribe(capacity)
  const before = view()
  const discard = table.deal!.discard
  expect(send(pay)).not.toHaveProperty('error')
  const result = view()
  expect(result.inspection).toMatchObject({
    state: 'returned', remaining: capacity - before.officials.length - 1,
    merchants: [{ playerId: pay.merchantId, net: { silver: -3, goods: [{ good: 'silk', count: -1 }] },
      report: { action: 'bribe', accepted: ['tea', 'tea', 'contraband'], payment: { silver: 3, goods: pay.goods } } }],
  })
  expect(result.balances.map(p => p.silver)).toEqual(before.balances.map((_, i) =>
    i === seat ? 47 : i === official ? 53 : 50))
  expect(result.warehouses[seat]).toMatchObject({ faceUp: [], hiddenCount: 0, ownHidden: [] })
  expect(result.warehouses[official]).toEqual({
    playerId: pay.inspectorId, faceUp: ['tea', 'tea', 'silk'], hiddenCount: 1,
  })
  expect(send(pay)).not.toHaveProperty('error')
  expect(send(accept)).not.toHaveProperty('error')
  expect(view()).toEqual(result)
  const recipient = view(official)
  expect(recipient.warehouses[official].ownHidden).toEqual(['salt'])
  expect(recipient.claims?.filter(c => c.complete).map(c => c.playerId)).toEqual([pay.merchantId])
  expect(recipient.inspection).toBeUndefined()
  for (const { id } of recipient.officials) {
    const officialView = view(table.room.players.findIndex(p => p.id === id))
    const claim = officialView.claims!.find(c => c.playerId === pay.merchantId)!
    expect(claim.report).toEqual({ action: 'bribe', accepted: ['tea', 'tea', 'contraband'],
      payment: { silver: 3, goods: id === pay.inspectorId ? pay.goods : ['tea', 'tea', 'silk', 'contraband'] } })
    expect(claim.net).toEqual({ silver: -3, goods: [{ good: 'silk', count: -1 }] })
    const received = officialView.officials.find(o => o.id === pay.inspectorId)!.net
    expect(received).toEqual({ silver: 3, goods: [{ good: 'tea', count: 2 }, { good: 'silk', count: 1 },
      { good: id === pay.inspectorId ? 'salt' : 'contraband', count: 1 }] })
  }
  const next = recipient.merchantIds.find(id => id !== pay.merchantId)
  expect(view(table.room.players.findIndex(p => p.id === next)).inspection).toEqual({ state: 'available' })
  expect(table.deal!.discard).toBe(discard)
  expect(table.deck.unique).toBe(capacity === 3 ? 156 : 204)
})

it('rejects wrong seats, stale or invalid bribes and ambiguous empty payments atomically', () => {
  const { view, official, send, pay } = acceptedBribe()
  const before = view()
  view(official)
  expect(send(pay)).toHaveProperty('error')
  view()
  for (const change of [
    { gameId: 'old' }, { round: 2 }, { inspectorId: 'other' }, { merchantId: 'other' },
    { amount: '0' }, { amount: 1 }, { amount: null }, { amount: '-2' }, { amount: '1.2' }, { amount: '51' },
    { goods: ['tea', 'tea', 'tea'] }, { goods: ['fake'] }, { goods: ['camphor'] }, { goods: null },
    { goods: 'salt' }, { goods: [null] }, { goods: [], amount: '' }, { noPayment: true },
    { noPayment: 'true', goods: [], amount: '' }, { noPayment: true, goods: [] },
  ]) {
    expect(send({ ...pay, ...change } as PhaseRequest)).toHaveProperty('error')
    expect(view()).toEqual(before)
  }
})

it('explicit No Payment completes once with no transfer or later charge', () => {
  const { view, send, pay } = acceptedBribe()
  const before = view()
  const skip = { ...pay, amount: '', goods: [], noPayment: true }
  for (const request of [skip, skip, pay]) {
    expect(send(request)).not.toHaveProperty('error')
    const result = view()
    expect(result.warehouses).toEqual(before.warehouses)
    expect(result.balances).toEqual(before.balances)
    expect(result.inspection).toMatchObject({ state: 'returned', remaining: 3,
      merchants: [{ report: { action: 'bribe', payment: { silver: 0, goods: [] } },
        net: { silver: 0, goods: [{ good: 'tea', count: 2 }, { good: 'salt', count: 1 }] } }] })
  }
})

it('can pay with hidden goods alone while keeping legal goods in the report', () => {
  const { view, send, pay, official } = acceptedBribe()
  const before = view()
  expect(send({ ...pay, amount: '', goods: ['salt'] })).not.toHaveProperty('error')
  const after = view()
  expect(after.balances).toEqual(before.balances)
  expect(after.inspection).toMatchObject({ merchants: [{ net: { silver: 0, goods: [{ good: 'tea', count: 2 }] } }] })
  expect(view(official).warehouses[official].ownHidden).toEqual(['salt'])
})

it.each(tableSizes)('shares only this warehouse with its official until close or settlement at %i seats', capacity => {
  const { seat, official, view, send, pay } = acceptedBribe(capacity)
  const { gameId, round, merchantId, inspectorId } = pay
  const share = { gameId, round, merchantId, inspectorId, type: 'warehouse', action: 'share', version: 0 } as const
  const close = { ...share, action: 'close', version: 1 } as const
  const before = view()
  expect(send({ ...share, round: round - 1 })).toHaveProperty('error')
  expect(send({ ...share, inspectorId: merchantId })).toHaveProperty('error')
  expect(view(official).warehouseInspection).toBeUndefined()
  expect(send(share)).toHaveProperty('error')
  view()
  expect(send(share)).not.toHaveProperty('error')
  expect(send(share)).not.toHaveProperty('error')
  expect(view().balances).toEqual(before.balances)
  for (let i = 0; i < capacity; i++) {
    const phone = view(i)
    if (i === official) {
      expect(phone.warehouseInspection).toEqual({ merchantId, version: 1, cards: ['silk', 'tea', 'tea', 'salt'] })
    } else {
      expect(phone.warehouseInspection).toBeUndefined()
      expect(send(close)).toHaveProperty('error')
    }
    if (i !== seat) expect(phone.warehouses[seat].ownHidden).toBeUndefined()
  }
  view(official)
  expect(send(close)).not.toHaveProperty('error')
  view()
  send(share) // A retry after dismissal must leave it closed.
  expect(view(official).warehouseInspection).toBeUndefined()
  view()
  send({ ...share, version: 1 })
  view(official)
  send(close)
  expect(view(official).warehouseInspection?.version).toBe(2)
  view()
  expect(send(pay)).not.toHaveProperty('error')
  expect(send(share)).toHaveProperty('error')
  expect(view(official).warehouseInspection).toBeUndefined()
})
