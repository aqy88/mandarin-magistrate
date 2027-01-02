import { inspectWarehouse, confirmPayment, confirmReturn, decideInspection, settleBribe, settleInspection } from './inspection.ts'
import { advanceDeclarations } from './declaration.ts'
import type { Game } from './game'
import { confirmDiscard, watchRedraws, redrawLanded } from './discard.ts'
import { acknowledgeNotice } from './supply.ts'
import { advanceRound } from './advance.ts'
import { phoneView } from './phone.ts'
import type { Server as HttpServer } from 'node:http'
import type { Http2SecureServer } from 'node:http2'
import { Server, type Socket } from 'socket.io'
import { nameKey } from '../src/room.ts'
import type { LobbyEvents, RoomEvents, RoomView } from '../src/room'
import { createRoomStore } from './rooms.ts'
import { createSeatRegistry, type Seat } from './seats.ts'

export function attachRoomServer(server: HttpServer | Http2SecureServer, rooms = createRoomStore()) {
  const seats = createSeatRegistry()
  const io = new Server<RoomEvents, LobbyEvents, {}, { seat?: Seat }>(
    server, { serveClient: false, destroyUpgrade: false },
  )

  function detach(seat: Seat, reason?: 'removed' | 'replaced' | 'ended' | 'lobbyCancelled') {
    const previous = seat.socketId && io.sockets.sockets.get(seat.socketId)
    if (previous) {
      delete previous.data.seat
      previous.leave(seat.room.code)
      if (reason) previous.emit(reason)
    }
    delete seat.socketId
  }

  function closeTable(room: RoomView, reason: 'ended' | 'lobbyCancelled') {
    for (const player of room.players) {
      const seat = seats.release(room, player.id)
      if (seat) detach(seat, reason)
    }
    rooms.close(room)
  }

  function sendPhone(target: Socket<RoomEvents, LobbyEvents, {}, { seat?: Seat }>) {
    const seat = target.data.seat
    if (!seat || seat.socketId !== target.id) return
    const game = rooms.gameFor(seat.room)
    if (game) target.emit('phoneView', phoneView(game, seat.player.id))
  }

  function sendPhones(room: RoomView) {
    for (const id of io.sockets.adapter.rooms.get(room.code) ?? []) {
      const peer = io.sockets.sockets.get(id)
      if (peer?.data.seat?.room === room) sendPhone(peer)
    }
  }

  io.on('connection', socket => {
    function bind(seat: Seat) {
      const { room, receipt } = seat
      if (seat.socketId !== socket.id) {
        // A phone may reconnect before the server detects the old connection dropping.
        detach(seat, 'replaced')
        seat.socketId = socket.id
        socket.data.seat = seat
        seat.player.connected = true
        socket.join(room.code)
        socket.to(room.code).emit('rosterChanged', room)
      }
      sendPhone(socket)
      return { room, seat: receipt }
    }

    socket.on('createRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      if (socket.data.seat) return reply(bind(socket.data.seat))
      const result = rooms.create(request)
      if ('error' in result) return reply(result)
      reply(bind(seats.reserve(result.room, result.room.players[0], true)))
    })

    socket.on('joinRoom', (request, reply) => {
      if (typeof reply !== 'function') return
      if (socket.data.seat) return reply(bind(socket.data.seat))
      // A fresh tab can recover a closed tab's seat, but never displace a live one.
      const saved = request?.token && seats.find(request.token)
      if (saved && !saved.socketId && (request.inviteId === undefined || request.inviteId === saved.room.inviteId) &&
          typeof request.code === 'string' &&
          typeof request.name === 'string' && request.code.trim().toUpperCase() === saved.room.code &&
          nameKey(request.name) === nameKey(saved.player.name)) {
        return reply(bind(saved))
      }
      const result = rooms.join(request)
      if ('error' in result) return reply(result)
      const { room } = result
      reply(bind(seats.reserve(room, room.players[room.players.length - 1], false)))
    })

    socket.on('resumeSeat', (token, reply) => {
      if (typeof reply !== 'function') return
      const seat = seats.find(token)
      if (!seat || (socket.data.seat && socket.data.seat !== seat)) {
        return reply({ error: 'This reservation is no longer available.' })
      }
      reply(bind(seat))
    })

    socket.on('startGame', reply => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat?.receipt.isHost) return reply({ error: 'Only the host can start the game.' })
      const { room } = seat
      if (room.gameId) {
        sendPhone(socket)
        return reply({ room })
      }
      const result = rooms.start(room)
      if ('room' in result) {
        socket.to(room.code).emit('rosterChanged', room)
        sendPhones(room)
      }
      reply(result)
    })

    socket.on('leaveLobby', (code, reply) => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat || seat.socketId !== socket.id || seat.room.code !== code) return reply({ error: 'No active seat.' })
      const { room, player } = seat
      if (room.gameId) return reply({ error: 'This game has already started.' })
      if (!seats.revokeGuest(room, player.id)) return reply({ error: 'Only guests can leave the lobby.' })
      rooms.removeGuest(room, player)
      detach(seat)
      socket.to(room.code).emit('rosterChanged', room)
      reply({})
    })

    socket.on('cancelLobby', (code, reply) => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat?.receipt.isHost || seat.socketId !== socket.id) return reply({ error: 'Only the host can cancel the lobby.' })
      if (seat.room.code !== code || seat.room.gameId) return reply({ error: 'This lobby is no longer open.' })
      closeTable(seat.room, 'lobbyCancelled')
      reply({})
    })

    socket.on('tableAction', (gameId, action, reply) => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat || seat.socketId !== socket.id) return reply({ error: 'No active seat.' })
      const { room, player } = seat
      const game = rooms.gameFor(room)
      if (!game || game.id !== gameId) return reply({ error: 'This game is no longer active.' })
      if (action === 'end') {
        if (!seat.receipt.isHost) return reply({ error: 'Only the host can end the game.' })
        closeTable(room, 'ended')
        return reply({ left: true })
      }
      if (!game.scores || (action !== 'again' && action !== 'menu')) {
        return reply({ error: 'Finish the game first.' })
      }
      const next = action === 'again' ? rooms.rematch(room, player) : undefined
      if (next && ('error' in next || 'waiting' in next)) return reply(next)
      if (!next && seat.receipt.isHost) room.rematch = 'declined'
      seats.release(room, player.id)
      delete socket.data.seat
      socket.leave(room.code)
      player.connected = false
      if (room.players.some(p => seats.has(p.id))) socket.to(room.code).emit('rosterChanged', room)
      else rooms.close(room)
      if (!next) return reply({ left: true })
      const lobby = next.room
      const joined = lobby.players[lobby.players.length - 1]
      reply(bind(seats.reserve(lobby, joined, joined === lobby.players[0])))
    })

    function play<T>(request: T, reply: (response: { error?: string }) => void,
      apply: (game: Game, id: string, request: T) => { error?: string; changed?: boolean }) {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat || seat.socketId !== socket.id) return reply({ error: 'No active seat.' })
      const game = rooms.gameFor(seat.room)
      if (!game) return reply({ error: 'Start the game first.' })
      if (game.reviews.has(seat.player.id) && apply !== advanceRound) {
        return reply({ error: 'Advance to the next round first.' })
      }
      const result = apply(game, seat.player.id, request)
      if (result.error) return reply({ error: result.error })
      if (result.changed) {
        if (game.pendingRedraws.size) watchRedraws(game, () => sendPhones(seat.room))
        sendPhones(seat.room)
      } else sendPhone(socket)
      reply({})
    }
    socket.on('redrawLanded', request => {
      const seat = socket.data.seat
      if (!seat || seat.socketId !== socket.id) return
      const game = rooms.gameFor(seat.room)
      if (game && redrawLanded(game, seat.player.id, request)) sendPhones(seat.room)
    })
    socket.on('acknowledgeNotice', (request, reply) => play(request, reply, acknowledgeNotice))
    socket.on('advanceRound', (request, reply) => play(request, reply, advanceRound))
    socket.on('confirmDiscard', (request, reply) => play(request, reply, confirmDiscard))
    socket.on('inspectWarehouse', (request, reply) => play(request, reply, inspectWarehouse))
    socket.on('settleBribe', (request, reply) => play(request, reply, settleBribe))
    socket.on('confirmPayment', (request, reply) => play(request, reply, confirmPayment))
    socket.on('settleInspection', (request, reply) => play(request, reply, settleInspection))
    socket.on('confirmReturn', (request, reply) => play(request, reply, confirmReturn))
    socket.on('decideInspection', (request, reply) => play(request, reply, decideInspection))
    socket.on('advanceDeclarations', (request, reply) => play(request, reply, advanceDeclarations))

    socket.on('manageSeats', (change, reply) => {
      if (typeof reply !== 'function') return
      const seat = socket.data.seat
      if (!seat?.receipt.isHost) return reply({ error: 'Only the host can manage seats.' })
      const { room } = seat
      // Reject before revoking a guest's private reconnect token.
      if (room.gameId) return reply({ error: 'This game has already started.' })
      if (change?.type === 'resize') {
        const result = rooms.resize(room, change.capacity)
        if ('error' in result) return reply(result)
      } else if (change?.type === 'remove') {
        const guest = seats.revokeGuest(room, change.playerId)
        if (!guest) return reply({ error: 'That guest is no longer at this table.' })
        rooms.removeGuest(room, guest.player)
        detach(guest, 'removed')
      } else {
        return reply({ error: 'Unknown seat change.' })
      }
      socket.to(room.code).emit('rosterChanged', room)
      reply({ room })
    })

    socket.on('disconnecting', () => {
      const seat = socket.data.seat
      if (!seat || seat.socketId !== socket.id) return
      delete seat.socketId
      seat.player.connected = false
      socket.to(seat.room.code).emit('rosterChanged', seat.room)
    })
  })
  return io
}
