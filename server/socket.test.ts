import { createServer } from 'node:http'
import { once } from 'node:events'
import { io, type Socket } from 'socket.io-client'
import { expect, it } from 'vitest'
import { attachRoomServer } from './socket'
import type { RoomEvents } from '../src/room'

it('creates distinct rooms over Socket.IO and handles a repeated request once', async () => {
  const server = createServer()
  const rooms = attachRoomServer(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a local port')
  const connect = (): Socket<{}, RoomEvents> =>
    io('http://127.0.0.1:' + address.port, { forceNew: true })
  const a = connect()
  const b = connect()
  try {
    const request = { hostName: 'Andy', capacity: 3 } as const
    const first = await a.timeout(2000).emitWithAck('createRoom', request)
    const second = await b.timeout(2000).emitWithAck('createRoom', request)
    expect(first).toMatchObject({
      room: { ...request, code: expect.stringMatching(/^[A-Z2-9]{6}$/), occupied: 1 },
    })
    expect(second).toHaveProperty('room.code')
    expect(second).not.toEqual(first)
    expect(await a.timeout(2000).emitWithAck('createRoom', request)).toEqual(first)
  } finally {
    a.disconnect()
    b.disconnect()
    await rooms.close()
  }
})
