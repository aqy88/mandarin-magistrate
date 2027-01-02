import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { isTableSize, type TableSize } from '../src/tableSize.ts'
import { limitName, nameLimit, nameKey, startBlocker } from '../src/room.ts'
import { createGame, type Game } from './game.ts'
import type { Player, RoomResult, RoomView } from '../src/room'
import { roomWords } from './words.ts'

const tooLong = 'Use a name of ' + nameLimit + ' characters or fewer.'

type Seeds = (size: TableSize) => { scheduleSeed: number; deckSeed: number }

export function createRoomStore(nextCode?: () => string, nextPlayerId: () => string = randomUUID, seeds?: Seeds) {
  const rooms = new Map<string, RoomView>()
  const games = new Map<string, Game>()

  function availableCode() {
    if (nextCode) {
      // Custom code sources are used by the developer room and tests.
      for (let attempt = 0; attempt <= rooms.size; attempt++) {
        const candidate = nextCode()
        if (!rooms.has(candidate)) return candidate
      }
      return
    }
    const available = roomWords.filter(word => !rooms.has(word))
    return available.length ? available[randomInt(available.length)] : undefined
  }

  function create(request: unknown): RoomResult {
    if (!request || typeof request !== 'object' ||
        !('hostName' in request) || typeof request.hostName !== 'string' ||
        !request.hostName.trim()) {
      return { error: 'Enter a host name.' }
    }
    if (!('capacity' in request) || !isTableSize(request.capacity)) {
      return { error: 'Choose 3 to 6 players.' }
    }

    const hostName = request.hostName.trim()
    if (limitName(hostName) !== hostName) return { error: tooLong }
    const code = availableCode()
    if (!code) return { error: 'All room codes are in use. Try again later.' }

    const room: RoomView = {
      code,
      // Only four-letter rooms accept invitations. Developer seats stay local.
      ...(/^[A-Z]{4}$/.test(code) && { inviteId: randomBytes(6).toString('hex') }),
      hostName,
      capacity: request.capacity,
      players: [{ id: nextPlayerId(), connected: true, name: hostName }],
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
    if ('inviteId' in request && request.inviteId !== undefined && (!room || request.inviteId !== room.inviteId)) {
      return { error: 'This invite has expired. Ask the host for a new link.' }
    }
    if (!room) return { error: 'Room not found. Check the code.' }
    if (room.gameId) return { error: 'This game has already started.' }
    if (!('name' in request) || typeof request.name !== 'string' || !request.name.trim()) {
      return { error: 'Enter your name.' }
    }
    const name = request.name.trim()
    if (limitName(name) !== name) return { error: tooLong }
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

  // Only the original host can open a new table. A cancelled rematch
  // cannot be recreated by someone still reviewing the previous scores.
  const rematches = new WeakMap<RoomView, RoomView>()
  function rematch(previous: RoomView, player: Player): RoomResult | { waiting: true } {
    const lobby = rematches.get(previous)
    if (lobby && rooms.get(lobby.code) === lobby) return join({ code: lobby.code, name: player.name })
    if (previous.rematch) return { error: 'The rematch is no longer available.' }
    if (player !== previous.players[0]) return { waiting: true }
    const next = create({ hostName: previous.hostName, capacity: previous.capacity })
    if ('room' in next) {
      previous.rematch = 'open'
      rematches.set(previous, next.room)
    }
    return next
  }

  return { create, join, removeGuest, resize, start, gameFor, close, rematch }
}
