import type { Server as HttpServer } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { Server } from 'socket.io'
import type { LobbyEvents, Player, RoomEvents, RoomView } from '../src/room'
import { createRoomStore } from './rooms.ts'

type Seat = { room: RoomView; player: Player; isHost: boolean }

export function attachRoomServer(server: HttpServer | Http2SecureServer) {
  const rooms = createRoomStore()
  const io = new Server<RoomEvents, LobbyEvents, {}, { seat?: Seat }>(
    server, { serveClient: false, destroyUpgrade: false },
  )

  // The in-memory adapter limits each lookup to the current table's 3–6 seats.
  function members(room: RoomView) {
    const ids = io.sockets.adapter.rooms.get(room.code) ?? []
    return Array.from(ids, id => io.sockets.sockets.get(id))
  }

  io.on('connection', socket => {
    socket.on('createRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      if (socket.data.seat) return reply({ room: socket.data.seat.room })
      const result = rooms.create(request)
      if ('room' in result) {
        const { room } = result
        socket.data.seat = { room, player: room.players[0], isHost: true }
        socket.join(room.code)
      }
      reply(result)
    })

    socket.on('joinRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      if (socket.data.seat) return reply({ room: socket.data.seat.room })
      const result = rooms.join(request)
      if ('room' in result) {
        const { room } = result
        socket.data.seat = { room, player: room.players[room.players.length - 1], isHost: false }
        socket.join(room.code)
        socket.to(room.code).emit('rosterChanged', room)
      }
      reply(result)
    })

    socket.on('manageSeats', (change, reply) => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat?.isHost) return reply({ error: 'Only the host can manage seats.' })
      const { room } = seat
      if (change?.type === 'resize') {
        const result = rooms.resize(room, change.capacity)
        if ('error' in result) return reply(result)
      } else if (change?.type === 'remove') {
        // A stale confirmation must never remove a new guest using the same name.
        const guest = members(room).find(client => {
          const target = client?.data.seat
          return target?.room === room && !target.isHost && target.player.id === change.playerId
        })
        if (!guest?.data.seat) return reply({ error: 'That guest is no longer at this table.' })
        rooms.leave(room, guest.data.seat.player.name)
        delete guest.data.seat
        guest.leave(room.code)
        guest.emit('removed')
      } else {
        return reply({ error: 'Unknown seat change.' })
      }
      socket.to(room.code).emit('rosterChanged', room)
      reply({ room })
    })

    socket.on('disconnecting', () => {
      const seat = socket.data.seat
      if (!seat) return
      const { room, player, isHost } = seat
      rooms.leave(room, player.name)
      if (isHost) {
        socket.to(room.code).emit('roomClosed')
        for (const client of members(room)) {
          if (client?.data.seat?.room === room) delete client.data.seat
        }
        io.in(room.code).socketsLeave(room.code)
      } else {
        socket.to(room.code).emit('rosterChanged', room)
      }
    })
  })
  return io
}
