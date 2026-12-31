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
