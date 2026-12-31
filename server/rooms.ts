import { randomInt, randomUUID } from 'node:crypto'
import { isTableSize } from '../src/tableSize.ts'
import { nameKey } from '../src/room.ts'
import type { Player, RoomResult, RoomView } from '../src/room'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomCode() {
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}

export function createRoomStore(nextCode = randomCode) {
  const rooms = new Map<string, RoomView>()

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
      players: [{ id: randomUUID(), connected: true, name: request.hostName.trim() }],
      get occupied() { return this.players.length },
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
    if (!('name' in request) || typeof request.name !== 'string' || !request.name.trim()) {
      return { error: 'Enter your name.' }
    }
    const name = request.name.trim()
    if (room.players.some(player => nameKey(player.name) === nameKey(name))) {
      return { error: 'That name is taken. Choose another.' }
    }
    if (room.occupied >= room.capacity) return { error: 'This room is full.' }
    room.players.push({ id: randomUUID(), connected: true, name })
    return { room }
  }

  function removeGuest(room: RoomView, player: Player) {
    if (player.name === room.hostName) return
    room.players = room.players.filter(guest => guest.id !== player.id)
  }

  function resize(room: RoomView, capacity: unknown): RoomResult {
    if (!isTableSize(capacity)) return { error: 'Choose 3 to 6 players.' }
    if (capacity < room.occupied) return { error: 'Remove a guest before reducing the table size.' }
    room.capacity = capacity
    return { room }
  }

  return { create, join, removeGuest, resize }
}
