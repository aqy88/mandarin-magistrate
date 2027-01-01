import { randomInt, randomUUID } from 'node:crypto'
import { isTableSize, type TableSize } from '../src/tableSize.ts'
import { nameKey, startBlocker } from '../src/room.ts'
import { createGame, type Game } from './game.ts'
import type { Player, RoomResult, RoomView } from '../src/room'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomCode() {
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}

type Seeds = (size: TableSize) => { scheduleSeed: number; deckSeed: number }

export function createRoomStore(nextCode = randomCode, nextPlayerId: () => string = randomUUID, seeds?: Seeds) {
  const rooms = new Map<string, RoomView>()
  const games = new Map<string, Game>()

  function create(request: unknown): RoomResult {
    if (!request || typeof request !== 'object' ||
        !('hostName' in request) || typeof request.hostName !== 'string' ||
        !request.hostName.trim()) {
      return { error: 'Enter a host name.' }
    }
    if (!('capacity' in request) || !isTableSize(request.capacity)) {
      return { error: 'Choose 3 to 6 players.' }
    }

    let code = nextCode()
    while (rooms.has(code)) code = nextCode()

    const room = {
      code,
      hostName: request.hostName.trim(),
      capacity: request.capacity,
      players: [{ id: nextPlayerId(), connected: true, name: request.hostName.trim() }],
      get occupied() { return this.players.length },
      get gameId() { return games.get(code)?.id },
    }
    rooms.set(code, room)
    return { room }
  }

  function join(request: unknown): RoomResult {
    if (!request || typeof request !== 'object' ||
        !('code' in request) || typeof request.code !== 'string') {
      return { error: 'Enter a room code.' }
    }
    const room = rooms.get(request.code.trim().toUpperCase())
    if (!room) return { error: 'Room not found. Check the code.' }
    if (room.gameId) return { error: 'This game has already started.' }
    if (!('name' in request) || typeof request.name !== 'string' || !request.name.trim()) {
      return { error: 'Enter your name.' }
    }
    const name = request.name.trim()
    if (room.players.some(player => nameKey(player.name) === nameKey(name))) {
      return { error: 'That name is taken. Choose another.' }
    }
    if (room.occupied >= room.capacity) return { error: 'This room is full.' }
    room.players.push({ id: nextPlayerId(), connected: true, name })
    return { room }
  }

  function removeGuest(room: RoomView, player: Player) {
    if (room.gameId || player.name === room.hostName) return
    room.players = room.players.filter(guest => guest.id !== player.id)
  }

  function resize(room: RoomView, capacity: unknown): RoomResult {
    if (room.gameId) return { error: 'This game has already started.' }
    if (!isTableSize(capacity)) return { error: 'Choose 3 to 6 players.' }
    if (capacity < room.occupied) return { error: 'Remove a guest before reducing the table size.' }
    room.capacity = capacity
    return { room }
  }

  function start(room: RoomView): RoomResult {
    if (room.gameId) return { room }
    const error = startBlocker(room)
    if (error) return { error }
    // Check and commit synchronously so competing requests see the same game.
    const replay = seeds?.(room.capacity)
    games.set(room.code, createGame(room, replay?.scheduleSeed, replay?.deckSeed))
    return { room }
  }

  function gameFor(room: RoomView) {
    return games.get(room.code)
  }

  function close(room: RoomView) {
    if (rooms.get(room.code) !== room) return
    games.delete(room.code)
    rooms.delete(room.code)
  }

  // Reviewers keep their scores until they leave. The first player to opt in
  // hosts the rematch and everyone else joins that same fresh lobby.
  const rematches = new WeakMap<RoomView, RoomView>()
  function rematch(previous: RoomView, name: string): RoomResult {
    const lobby = rematches.get(previous)
    if (lobby && rooms.get(lobby.code) === lobby) return join({ code: lobby.code, name })
    const next = create({ hostName: name, capacity: previous.capacity })
    if ('room' in next) rematches.set(previous, next.room)
    return next
  }

  return { create, join, removeGuest, resize, start, gameFor, close, rematch }
}
