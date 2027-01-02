import { expect, it } from 'vitest'
import { createDeveloperRoom } from './developer'
import { quotePayment } from '../src/payment'
import { tableSizes, type TableSize } from '../src/tableSize'
import type { InspectionSample } from '../src/developer'
import { goods as catalog, type GoodId } from '../src/goods'
import type { PhaseRequest } from '../src/phone'

function setup(sample: InspectionSample, capacity: TableSize = 6) {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity })
  const table = control({ type: 'sampleInspection', sample })
  if ('error' in table) throw new Error(table.error)
  const { gameId, round, playerId, inspectorId } = table.phone!
  const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
  const merchant = table.seat
  const inspector = table.room.players.findIndex(p => p.id === inspectorId)
  const payer = sample === 'official' ? inspector : merchant
  const recipient = payer === merchant ? inspector : merchant
  function view(seat: number) {
    const state = control({ type: 'view', seat })
    if ('error' in state) throw new Error(state.error)
    return state.phone!
  }
  function send(seat: number, request: PhaseRequest) {
    view(seat)
    return control({ type: 'phase', request })
  }
  const next = () => send(merchant, { ...crate, type: 'settle' })
  const confirm = () => send(merchant, { ...crate, type: 'return' })
  const pay = (goods: GoodId[], seat = payer) => send(seat, { ...crate, type: 'pay', goods })
  send(merchant, { ...crate, type: 'decide', decision: 'inspect' })
  return { table, crate, view, merchant, inspector, payer, recipient, send, next, confirm, pay }
}

const scenarios = [
  { sample: 'cleared', goods: ['tea', 'tea'], silver: 0, value: 4, forgiven: 0 },
  { sample: 'mixed', goods: ['silk', 'salt'], silver: 2, value: 10, forgiven: 0 },
  { sample: 'short', goods: ['silk'], silver: 2, value: 4, forgiven: 6 },
  { sample: 'empty', goods: [], silver: 0, value: 0, forgiven: 12 },
  { sample: 'official', goods: ['camphor', 'salt'], silver: 1, value: 9, forgiven: 0 },
] as const

it.each(tableSizes)('settles goods and silver once in every debt sample at %i seats', capacity => {
  for (const { sample, goods, silver, value, forgiven } of scenarios) {
    const { table, crate, view, merchant, inspector, payer, recipient, next, confirm, pay } = setup(sample, capacity)
    const before = view(payer)
    const stock = before.warehouses[payer]
    const discard = table.deal!.discard
    const offer = [...goods]
    expect(pay(offer)).toHaveProperty('error')
    next()
    const pending = view(payer)
    expect(pending.inspection).toMatchObject({ state: 'payment',
      merchantId: crate.merchantId, inspectorId: crate.inspectorId, payerId: pending.playerId, silver,
    })
    expect(view(recipient).inspection).toEqual(pending.inspection)
    expect(view(recipient).warehouses[payer].ownHidden).toBeUndefined()
    expect(pending.balances[payer].silver).toBe(0)
    expect(pending.balances[recipient].silver).toBe(50 + silver)
    expect(pending.warehouses[payer]).toEqual(stock)
    expect(confirm()).toHaveProperty('error')
    expect(pay(offer, recipient)).toHaveProperty('error')
    next()
    expect(view(payer)).toEqual(pending)
    expect(pay(offer)).not.toHaveProperty('error')
    const compensation = sample === 'official'
    const complete = () => view(inspector).claims?.find(c => c.playerId === crate.merchantId)?.complete
    expect(complete()).toBe(!compensation)
    expect(view(merchant).inspection?.state).toBe(compensation ? 'returning' : 'returned')
    expect(view(payer).warehouses[payer]).toMatchObject({ faceUp: [], hiddenCount: 0 })
    expect(view(payer).balances).toEqual(pending.balances)
    if (compensation) confirm()
    expect(complete()).toBe(true)
    const returned = view(merchant)
    expect(offer.reduce((sum, id) => sum + catalog.find(g => g.id === id)!.value, 0)).toBe(value)
    const delta = compensation ? silver : -silver
    const changes = compensation ? [{ good: 'tea', count: 3 }] : []
    if (sample !== 'cleared') changes.push(...offer.map(good => ({ good, count: compensation ? 1 : -1 })))
    expect(returned.inspection).toMatchObject({
      state: 'returned', merchants: [{ report: { action: 'inspect', payment: { silver, goods: offer }, forgiven },
        net: { silver: delta || 0, goods: changes } }],
    })
    const received = view(recipient).warehouses[recipient]
    expect(received.ownHidden).toEqual(stock.ownHidden)
    expect(received.faceUp).toEqual([...before.warehouses[recipient].faceUp, ...stock.faceUp])
    expect(table.deal!.discard).toBe(discard)
    expect(table.deck.unique).toBe(capacity === 3 ? 156 : 204)
    expect(pay(offer)).not.toHaveProperty('error')
    next()
    confirm()
    expect(view(merchant)).toEqual(returned)
    expect(view(recipient).warehouses[recipient]).toEqual(received)
  }
})

it('rejects forged, incomplete, stale and out-of-order payments without changing stock or applying silver twice', () => {
  const { view, payer, inspector, crate, send, pay, next } = setup('mixed')
  next()
  const pending = view(payer)
  const witness = view(inspector)
  for (const bad of [[], ['salt'], ['salt', 'silk'], ['silk'], ['silk', 'silk'], ['tea'], ['bad'], null, 'silk']) {
    expect(pay(bad as GoodId[])).toHaveProperty('error')
  }
  for (const override of [{ gameId: 'old' }, { round: 5 }, { inspectorId: 'wrong' }, { merchantId: 'wrong' }]) {
    expect(send(payer, { ...crate, ...override, type: 'pay', goods: ['silk', 'salt'] })).toHaveProperty('error')
  }
  expect(pay(['silk', 'salt'], 5)).toHaveProperty('error')
  expect(view(payer)).toEqual(pending)
  expect(view(inspector)).toEqual(witness)
  expect(view(4).inspection).toEqual({ state: 'busy' })
  expect(view(1).inspection).toEqual({ state: 'available' })
  expect(view(5).inspection).toBeUndefined()
  expect(view(5).warehouses[payer].ownHidden).toBeUndefined()
  expect(pay(['silk', 'salt'])).not.toHaveProperty('error')
  expect(view(4).inspection).toEqual({ state: 'available' })
  expect(view(5).warehouses[inspector]).toMatchObject({ faceUp: ['silk'], hiddenCount: 1 })
  expect(view(5).warehouses[inspector].ownHidden).toBeUndefined()
})

it('lets a debtor choose a sufficient legal good, blocks extras, and forgives only exhausted assets', () => {
  const stock: GoodId[] = ['silk', 'tea', 'salt']
  expect(quotePayment(stock, ['silk'], 3)).toMatchObject({ canPay: true, value: 4, showContraband: false })
  expect(quotePayment(stock, ['silk', 'tea'], 3)).toBeUndefined()
  expect(quotePayment(stock, ['tea', 'salt'], 3)).toBeUndefined()
  expect(quotePayment(stock, ['tea', 'silk'], 7)).toMatchObject({ canPay: false, showContraband: true })
  expect(quotePayment(stock, stock, 16)).toMatchObject({ canPay: true, forgiven: 4 })
})
