import { createServer } from 'node:http'
import { once } from 'node:events'
import { io, type Socket } from 'socket.io-client'
import { expect, it, onTestFinished } from 'vitest'
import { attachRoomServer } from './socket'
import type { LobbyEvents, RoomEvents, RoomView, SeatChange } from '../src/room'

async function openTableServer(count = 3) {
  const server = createServer()
  const rooms = attachRoomServer(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a local port')
  const connect = (): Socket<LobbyEvents, RoomEvents> =>
    io('http://127.0.0.1:' + address.port, { forceNew: true })
  const clients = Array.from({ length: count }, connect)
  onTestFinished(async () => {
    clients.forEach(client => client.disconnect())
    await rooms.close()
  })
  return clients
}

it('creates distinct rooms over Socket.IO and handles a repeated request once', async () => {
  const [a, b] = await openTableServer()
  const request = { hostName: 'Andy', capacity: 3 } as const
  const first = await a.timeout(2000).emitWithAck('createRoom', request)
  const second = await b.timeout(2000).emitWithAck('createRoom', request)
  expect(first).toMatchObject({
    room: { ...request, code: expect.stringMatching(/^[A-Z2-9]{6}$/), occupied: 1 },
  })
  expect(second).toHaveProperty('room.code')
  expect(second).not.toEqual(first)
  expect(await a.timeout(2000).emitWithAck('createRoom', request)).toEqual(first)
})

it('broadcasts only to table members and releases guests when the host leaves', async () => {
  const [host, guest, other] = await openTableServer()
  const create = (hostName: string) => ({ hostName, capacity: 3 as const })
  const a = await host.timeout(2000).emitWithAck('createRoom', create('Andy'))
  const b = await other.timeout(2000).emitWithAck('createRoom', create('Sam'))
  if ('error' in a || 'error' in b) throw new Error('Room creation failed')
  const unrelated: RoomView[] = []
  other.on('rosterChanged', room => unrelated.push(room))
  const request = { code: a.room.code, name: 'Lin' }
  const update = new Promise<RoomView>(resolve => host.once('rosterChanged', resolve))
  const result = await guest.timeout(2000).emitWithAck('joinRoom', request)
  expect(await update).toMatchObject({ players: [{ name: 'Andy' }, { name: 'Lin' }], occupied: 2 })
  expect(await guest.timeout(2000).emitWithAck('joinRoom', request)).toEqual(result)

  const closed = new Promise<void>(resolve => guest.once('roomClosed', resolve))
  host.disconnect()
  await closed
  expect(unrelated).toEqual([])
  expect(await guest.timeout(2000).emitWithAck('joinRoom', request)).toHaveProperty('error')
  const joined = await guest.timeout(2000).emitWithAck('joinRoom', { ...request, code: b.room.code })
  expect(joined).toMatchObject({ room: { players: [{ name: 'Sam' }, { name: 'Lin' }] } })
})

it('allows only the host to free a seat and shrink a full table', async () => {
  const [host, a, b, c, extra] = await openTableServer(5)
  const result = await host.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 4 })
  if ('error' in result) throw new Error(result.error)
  const { code } = result.room
  const join = (client: typeof a, name: string) =>
    client.timeout(2000).emitWithAck('joinRoom', { code, name })
  await join(a, 'Lin')
  await join(b, 'Mei')
  const full = await join(c, 'Sam')
  if ('error' in full) throw new Error(full.error)
  expect(full.room.occupied).toBe(4)
  expect(await join(extra, 'Alex')).toEqual({ error: 'This room is full.' })

  const resize = { type: 'resize', capacity: 3 } as const
  const remove = { type: 'remove', playerId: full.room.players[3].id } as const
  const manage = (client: typeof a, change: SeatChange) =>
    client.timeout(2000).emitWithAck('manageSeats', change)
  expect(await manage(host, resize)).toHaveProperty('error')
  expect(await manage(a, { type: 'resize', capacity: 6 })).toHaveProperty('error')
  expect(await manage(a, remove)).toHaveProperty('error')
  expect(await manage(host, { ...remove, playerId: full.room.players[0].id })).toHaveProperty('error')

  const removed = new Promise<void>(resolve => c.once('removed', resolve))
  const updates: RoomView[] = []
  c.on('rosterChanged', room => updates.push(room))
  expect(await manage(host, remove)).toMatchObject({ room: { occupied: 3, capacity: 4 } })
  await removed
  expect(await manage(host, resize)).toMatchObject({ room: { occupied: 3, capacity: 3 } })
  expect(await join(c, 'Sam')).toHaveProperty('error')
  expect(updates).toEqual([])
  await manage(host, { type: 'resize', capacity: 4 })
  expect(await join(c, 'Sam')).toMatchObject({ room: { occupied: 4 } })
  expect(await manage(host, remove)).toHaveProperty('error')
  expect(await join(extra, 'Alex')).toHaveProperty('error')
})
