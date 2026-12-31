import { expect, it, vi } from 'vitest'
import { createRoomStore } from './rooms'

const request = { hostName: '  Andy  ', capacity: 3 }

it('seats the host and retries a collision without replacing a room', () => {
  const code = vi.fn().mockReturnValueOnce('ABC234').mockReturnValueOnce('ABC234')
    .mockReturnValueOnce('XYZ789')
  const rooms = createRoomStore(code)
  expect(rooms.create(request)).toEqual({
    room: { code: 'ABC234', hostName: 'Andy', players: [{ name: 'Andy', id: expect.any(String), connected: true }], capacity: 3, occupied: 1 },
  })
  expect(rooms.create({ ...request, capacity: 6 })).toEqual({
    room: { code: 'XYZ789', hostName: 'Andy', players: [{ name: 'Andy', id: expect.any(String), connected: true }], capacity: 6, occupied: 1 },
  })
  expect(code).toHaveBeenCalledTimes(3)
})

it.each([null, {}, { hostName: '  ', capacity: 3 }, { ...request, capacity: 2 },
  { ...request, capacity: 7 }, { ...request, capacity: '3' }])(
  'rejects invalid input %j before allocating a code', input => {
    const code = vi.fn()
    expect(createRoomStore(code).create(input)).toHaveProperty('error')
    expect(code).not.toHaveBeenCalled()
  },
)

it('keeps the host first and rejects invalid joins without changing the list', () => {
  const rooms = createRoomStore(() => 'ABC234')
  const result = rooms.create(request)
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  const code = room.code
  for (const invalid of [null, {}, { code, name: '  ' }, { code, name: ' andY ' },
    { code: 'XXXXXX', name: 'Lin' }]) {
    expect(rooms.join(invalid)).toHaveProperty('error')
    expect(room.players.map(p => p.name)).toEqual(['Andy'])
  }
  rooms.join({ code: ' abc234 ', name: ' Lin ' })
  expect(rooms.join({ code, name: 'LIN' })).toHaveProperty('error')
  rooms.join({ code, name: 'Mei' })
  expect(rooms.join({ code, name: 'Alex' })).toHaveProperty('error')
  expect(room.players.map(p => p.name)).toEqual(['Andy', 'Lin', 'Mei'])
  expect(room.occupied).toBe(3)
})

it.each([2, 7, 4.5, '6', null])('rejects invalid resize to %j', capacity => {
  const rooms = createRoomStore()
  const result = rooms.create(request)
  if ('error' in result) throw new Error(result.error)
  expect(rooms.resize(result.room, capacity)).toHaveProperty('error')
  expect(result.room.capacity).toBe(3)
})

it.each([3, 4, 5, 6])('locks a full %i-seat table once and keeps the same game', capacity => {
  const rooms = createRoomStore()
  const result = rooms.create({ ...request, capacity })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  const { code } = room
  for (let i = 1; i < capacity; i++) {
    expect(rooms.start(room)).toHaveProperty('error')
    expect(room.gameId).toBeUndefined()
    rooms.join({ code, name: 'Guest ' + i })
  }
  for (const player of room.players) {
    player.connected = false
    expect(rooms.start(room)).toHaveProperty('error')
    expect(room.gameId).toBeUndefined()
    player.connected = true
  }
  const playerIds = room.players.map(player => player.id)
  expect(rooms.start(room)).toHaveProperty('room.gameId', expect.any(String))
  const gameId = room.gameId
  expect(rooms.resize(room, capacity === 6 ? 5 : 6)).toHaveProperty('error')
  rooms.removeGuest(room, room.players[1])
  expect(rooms.join({ code, name: 'Late' })).toHaveProperty('error')
  expect(rooms.start(room)).toHaveProperty('room.gameId', gameId)
  expect(room.players.map(player => player.id)).toEqual(playerIds)
  expect(room.capacity).toBe(capacity)
})
