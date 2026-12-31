import type { Server as HttpServer } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { Server } from 'socket.io'
import type { RoomEvents, RoomView } from '../src/room'
import { createRoomStore } from './rooms.ts'

export function attachRoomServer(server: HttpServer | Http2SecureServer) {
  const rooms = createRoomStore()
  const io = new Server<RoomEvents>(server, { serveClient: false, destroyUpgrade: false })

  io.on('connection', socket => {
    // Duplicate submissions on one connection return the original room.
    let hosted: RoomView | undefined
    socket.on('disconnect', () => {
      if (hosted) rooms.remove(hosted.code)
    })
    socket.on('createRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      if (hosted) return reply({ room: hosted })
      const result = rooms.create(request)
      if ('room' in result) hosted = result.room
      reply(result)
    })
  })
  return io
}
