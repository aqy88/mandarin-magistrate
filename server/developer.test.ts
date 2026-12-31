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
