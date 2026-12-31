import type { Server as HttpServer } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { Server } from 'socket.io'
import type { LobbyEvents, RoomEvents, RoomView } from '../src/room'
import { createRoomStore } from './rooms.ts'

export function attachRoomServer(server: HttpServer | Http2SecureServer) {
  const rooms = createRoomStore()
  const io = new Server<RoomEvents, LobbyEvents>(server, { serveClient: false, destroyUpgrade: false })

  io.on('connection', socket => {
    let seat: { room: RoomView; name: string } | undefined

    // Closing a table removes its guests from the channel, freeing them to join another.
    function currentRoom() {
      return seat && socket.rooms.has(seat.room.code) ? seat.room : undefined
    }

    socket.on('createRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      const current = currentRoom()
      if (current) return reply({ room: current })
      const result = rooms.create(request)
      if ('room' in result) {
        seat = { room: result.room, name: result.room.hostName }
        socket.join(result.room.code)
      }
      reply(result)
    })

    socket.on('joinRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      const current = currentRoom()
      if (current) return reply({ room: current })
      const result = rooms.join(request)
      if ('room' in result) {
        const { room } = result
        seat = { room, name: request.name.trim() }
        socket.join(room.code)
        socket.to(room.code).emit('rosterChanged', room)
      }
      reply(result)
    })

    socket.on('disconnecting', () => {
      if (!seat || !currentRoom()) return
      const { room, name } = seat
      rooms.leave(room, name)
      if (name === room.hostName) {
        socket.to(room.code).emit('roomClosed')
        io.in(room.code).socketsLeave(room.code)
      } else {
        socket.to(room.code).emit('rosterChanged', room)
      }
    })
  })
  return io
}
