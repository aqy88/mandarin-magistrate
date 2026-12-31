import { expect, it } from 'vitest'
import { scheduleOfficials } from './schedule'
import { createDeveloperRoom } from './developer'
import { createRoomStore } from './rooms'

const examples = [
  { capacity: 3, order: ['Lin', 'Mei', 'Andy'] },
  { capacity: 4, order: ['Mei', 'Sam', 'Andy', 'Lin'] },
  { capacity: 5, order: ['Mei', 'Sam', 'Lily', 'Andy', 'Lin'] },
] as const

it.each(examples)('repeats one permutation and covers every merchant at $capacity seats', ({ capacity }) => {
  const ids = Object.freeze(Array.from({ length: capacity }, (_, i) => 'p' + i))
  for (const seed of [0, 1, 42, 1234, 9999]) {
    const rounds = scheduleOfficials(ids, seed)!
    expect(rounds).toHaveLength(capacity * 3)
    const order = rounds.slice(0, capacity).map(r => r.assignments[0].magistrate)
    expect([...order].sort()).toEqual(ids)
    rounds.forEach((r, i) => {
      expect(r.round).toBe(i + 1)
      expect(r.rotation).toBe(Math.floor(i / capacity) + 1)
      expect(r.assignments).toHaveLength(1)
      const { magistrate, merchants } = r.assignments[0]
      expect(magistrate).toBe(order[i % capacity])
      expect([...merchants].sort()).toEqual(ids.filter(id => id !== magistrate))
    })
  }
})

it.each(examples)('reproduces the developer test plan at $capacity seats', ({ capacity, order }) => {
  const control = createDeveloperRoom()
  for (let run = 0; run < 2; run++) {
    control({ type: 'reset', capacity })
    const view = control({ type: 'start' })
    if ('error' in view) throw new Error(view.error)
    const names = new Map(view.room.players.map(p => [p.id, p.name]))
    expect(view.schedule!.map(r => names.get(r.assignments[0].magistrate))).toEqual([...order, ...order, ...order])
    const snapshot = structuredClone(view.schedule)
    expect(control({ type: 'view', seat: 1 })).toHaveProperty('schedule', snapshot)
    expect(control({ type: 'pause', paused: true })).toHaveProperty('schedule', snapshot)
  }
})

it('preserves the schedule and public seat order across a repeated Start', () => {
  const rooms = createRoomStore()
  const result = rooms.create({ hostName: 'A', capacity: 3 })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (const name of ['B', 'C']) rooms.join({ code: room.code, name })
  const ids = room.players.map(p => p.id)
  rooms.start(room)
  const schedule = rooms.gameFor(room)?.schedule
  expect(schedule).toHaveLength(9)
  rooms.start(room)
  expect(rooms.gameFor(room)?.schedule).toBe(schedule)
  expect(room.players.map(p => p.id)).toEqual(ids)
  expect(room).not.toHaveProperty('schedule')
})

it('leaves six seats for paired scheduling', () => {
  expect(scheduleOfficials(['A', 'B', 'C', 'D', 'E', 'F'])).toBeUndefined()
})
