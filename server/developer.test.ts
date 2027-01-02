import { expect, it } from 'vitest'
import { tableSizes } from '../src/tableSize'
import { createDeveloperRoom } from './developer'

it.each(tableSizes)('replays %i fixed seats after starting, pausing and resetting', capacity => {
  const control = createDeveloperRoom()
  const reset = { type: 'reset', capacity } as const
  const initial = structuredClone(control(reset))
  if ('error' in initial) throw new Error(initial.error)
  expect(initial.room.players).toHaveLength(capacity)
  expect(new Set(initial.room.players.map(p => p.id)).size).toBe(capacity)
  expect(control({ type: 'start' })).toHaveProperty('room.gameId', expect.any(String))
  control({ type: 'pause', paused: true })
  control({ type: 'view', seat: capacity - 1 })
  expect(control(reset)).toEqual(initial)
  expect(createDeveloperRoom()(reset)).toEqual(initial)
})

it('blocks play during pause and in guest views and validates seat selections', () => {
  const control = createDeveloperRoom()
  const start = { type: 'start' } as const
  control({ type: 'pause', paused: true })
  expect(control(start)).toHaveProperty('error')
  expect(control({ type: 'view', seat: 2 })).toMatchObject({ seat: 2, paused: true })
  expect(control({ type: 'view', seat: 3 })).toHaveProperty('error')
  expect(control({ type: 'pause', paused: false })).toMatchObject({ seat: 2 })
  expect(control(start)).toHaveProperty('error')
  control({ type: 'view', seat: 0 })
  expect(control(start)).toHaveProperty('room.gameId', expect.any(String))
})

it.each(tableSizes)('stocks repeatable warehouses without leaking hidden identities at %i seats', capacity => {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity })
  expect(control({ type: 'sampleWarehouses' })).toHaveProperty('error')
  const empty = control({ type: 'start' })
  if ('error' in empty) throw new Error(empty.error)
  const hand = empty.phone!.hand
  const draw = empty.deal!.draw
  expect(empty.phone!.warehouses.every(w => !w.faceUp.length && !w.hiddenCount)).toBe(true)
  const sample = control({ type: 'sampleWarehouses' })
  if ('error' in sample) throw new Error(sample.error)
  const own = sample.phone!.warehouses[0]
  expect(own.faceUp.filter(g => g === 'tea')).toHaveLength(12)
  expect(own.faceUp.includes('porcelain')).toBe(capacity > 3)
  expect(own.ownHidden).toEqual(['tea', 'salt', 'salt', 'salt', 'opium', 'opium', 'guns', 'christian-literature'])
  expect(sample.phone!.warehouses[1]).not.toHaveProperty('ownHidden')
  const loadedDraw = sample.deal!.draw
  expect(loadedDraw).toBe(draw - own.faceUp.length - own.hiddenCount - 8)
  expect(sample.deck.unique).toBe(capacity === 3 ? 156 : 204)
  expect(sample.phone!.hand).toEqual(hand)
  expect(control({ type: 'sampleWarehouses' })).toHaveProperty('deal.draw', loadedDraw)
  for (let seat = 1; seat < capacity; seat++) {
    const other = control({ type: 'view', seat })
    if ('error' in other) throw new Error(other.error)
    expect(other.phone!.warehouses[0]).toEqual({ playerId: own.playerId, faceUp: own.faceUp, hiddenCount: 8 })
    expect(other.phone!.warehouses[seat].ownHidden).toEqual(seat === 1 ? ['camphor', 'opium', 'opium'] : [])
  }
  control({ type: 'reset', capacity })
  expect(control({ type: 'start' })).toHaveProperty('deal.draw', draw)
})

it.each([1, 2, 3, 4, 5, 6])('packs %i real cards for the first inspection sample merchant', crateSize => {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity: 6 })
  const sample = control({ type: 'sampleInspection', crateSize })
  if ('error' in sample) throw new Error(sample.error)
  const { hand, ownDeclaration, phase } = sample.phone!
  expect(phase).toBe('Inspection')
  expect(hand).toHaveLength(6)
  expect(ownDeclaration).toEqual({ good: 'tea', cardIds: hand.slice(0, crateSize).map(c => c.id) })
  expect(control({ type: 'view', seat: 1 })).toHaveProperty('phone.ownDeclaration.cardIds.length', 1)
})

it('rejects an invalid inspection sample size before starting the game', () => {
  const control = createDeveloperRoom()
  for (const crateSize of [0, 7, 2.5]) {
    expect(control({ type: 'sampleInspection', crateSize })).toHaveProperty('error')
  }
  expect(control({ type: 'sampleInspection' })).toHaveProperty('phone.ownDeclaration.cardIds.length', 6)
})

it.each(tableSizes)('passes every sample crate and updates all summaries at %i seats', capacity => {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity })
  const sample = control({ type: 'sampleInspection' })
  if ('error' in sample) throw new Error(sample.error)
  const phone = (seat: number) => {
    const view = control({ type: 'view', seat })
    if ('error' in view) throw new Error(view.error)
    return view.phone!
  }
  const seats = sample.room.players.map((_, i) => i)
  const merchants = seats.filter(i => phone(i).inspectorId)
  control({ type: 'sampleWarehouses' })
  for (const [index, seat] of merchants.entries()) {
    const { gameId, round, playerId, inspectorId } = phone(seat)
    const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
    expect(control({ type: 'phase', request: { ...crate, type: 'decide', decision: 'pass' } }))
      .toHaveProperty('phone.inspection.state', 'returning')
    expect(control({ type: 'phase', request: { ...crate, type: 'return' } }))
      .toHaveProperty('phone.inspection.remaining', merchants.length - index - 1)
    const first = phone(merchants[0]).inspection
    if (first?.state !== 'returned') throw new Error('Missing receipt')
    expect(first.merchants).toHaveLength(index === merchants.length - 1 ? merchants.length : 1)
    expect(sample.deck.unique).toBe(capacity === 3 ? 156 : 204)
  }
  for (const i of seats) {
    const view = phone(i)
    if (merchants.includes(i)) {
      const report = view.inspection
      if (report?.state !== 'returned') throw new Error('Missing completed report')
      expect(report.remaining).toBe(0)
      expect(report.merchants[0].playerId).toBe(view.playerId)
      expect(report.merchants).toHaveLength(merchants.length)
      expect(report.officials.map(o => o.net)).toEqual(view.officials.map(() => ({ silver: 0, goods: [] })))
      for (const row of report.merchants.slice(1)) {
        // Discards are public at round end. Admitted contraband stays hidden.
        expect(JSON.stringify([row.report, row.net])).not.toMatch(/"(opium|salt|christian-literature|guns)"/)
      }
    } else {
      expect(view.claims?.filter(c => c.complete)).toHaveLength(merchants.length)
    }
  }
  if (capacity === 6) {
    const andy = phone(0)
    const stock = andy.warehouses[0]
    expect(stock.faceUp.filter(g => g === 'tea')).toHaveLength(14)
    expect(stock.ownHidden?.filter(g => g === 'opium')).toHaveLength(3)
    expect(andy.inspection).toHaveProperty('merchants.0.net.goods', expect.arrayContaining([{ good: 'opium', count: 1 }]))
  }
})

it.each(tableSizes)('settles cards and then silver exactly once at %i seats', capacity => {
  for (const [sample, kind, amount, admitted, confiscated] of [
    ['honest', 'compensation', 6, ['tea', 'tea', 'tea'], []],
    ['salt', 'fine', 4, ['tea', 'tea'], ['salt']],
    ['none', 'fine', 10, [], ['silk', 'salt', 'opium']],
  ] as const) {
    const control = createDeveloperRoom()
    control({ type: 'reset', capacity })
    const view = control({ type: 'sampleInspection', sample })
    if ('error' in view) throw new Error(view.error)
    const { gameId, round, playerId, inspectorId, hand } = view.phone!
    const discard = view.deal!.discard
    const request = { gameId, round, merchantId: playerId, inspectorId: inspectorId!,
      type: 'decide', decision: 'inspect' } as const
    const expected = { state: 'revealed', cards: [...admitted, ...confiscated],
      result: { kind, amount, admitted, confiscated } }
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(control({ type: 'phase', request })).toHaveProperty('phone.inspection', expected)
      const phone = view.phone!
      expect(phone.hand).toEqual(hand.slice(3))
      expect(phone.warehouses[view.seat]).toEqual({ playerId, faceUp: admitted, hiddenCount: 0, ownHidden: [] })
      expect(view.deal!.discard).toBe(discard + confiscated.length)
      expect(phone.balances.every(b => b.silver === 50)).toBe(true)
      expect(view.deck.unique).toEqual(capacity === 3 ? 156 : 204)
    }
    expect(control({ type: 'phase', request: { ...request, type: 'return' } })).toHaveProperty('error')
    const next = { ...request, type: 'settle' } as const
    const delta = kind === 'fine' ? -amount : amount
    const expectedBalances = view.phone!.balances.map(({ id }) => ({
      id, silver: 50 + (id === playerId ? delta : id === inspectorId ? -delta : 0),
    }))
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(control({ type: 'phase', request: next })).toHaveProperty('phone.inspection', { state: 'returning' })
      expect(view.phone!.balances).toEqual(expectedBalances)
    }
    const summary = { state: 'returned', remaining: capacity === 6 ? 3 : capacity - 2,
      merchants: [{ report: { action: 'inspect', accepted: admitted, confiscated, payment: { silver: amount, goods: [] }, forgiven: 0 },
        net: { silver: delta } }] }
    for (const action of [{ ...request, type: 'return' } as const, next]) {
      expect(control({ type: 'phase', request: action })).toMatchObject({ phone: { inspection: summary } })
    }
    expect(view.phone!.balances).toEqual(expectedBalances)
    expect(view.deal!.discard).toBe(discard + confiscated.length)
  }
})
