import { randomInt } from 'node:crypto'
import { isTableSize } from '../src/tableSize.ts'
import type { RoomResult, RoomView } from '../src/room'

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
      occupied: 1,
    }
    rooms.set(code, room)
    return { room }
  }

  return { create, remove: (code: string) => rooms.delete(code) }
}
