import { buildDeck, inspectDeck } from './deck.ts'
import type { Server } from 'socket.io'
import type { DeveloperAction, DeveloperEvents, DeveloperView } from '../src/developer'
import { isTableSize, type TableSize } from '../src/tableSize.ts'
import { createRoomStore } from './rooms.ts'

const scheduleSeed = 42
const names = ['Andy', 'Lin', 'Mei', 'Sam', 'Lily', 'Alex']

function setup(capacity: TableSize) {
  let index = 0
  const rooms = createRoomStore(() => 'DEV00' + capacity, () => 'seat-' + ++index, scheduleSeed)
  const result = rooms.create({ hostName: names[0], capacity })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (const name of names.slice(1, capacity)) {
    const joined = rooms.join({ code: room.code, name })
    if ('error' in joined) throw new Error(joined.error)
  }
  const preview = inspectDeck(buildDeck(capacity))
  const view: DeveloperView = {
    room, seat: 0, paused: false,
    scheduleSeed,
    get schedule() { return rooms.gameFor(room)?.schedule },
    get deck() {
      const game = rooms.gameFor(room)
      return game ? inspectDeck(game.drawPile) : preview
    },
  }
  return { rooms, view }
}

export function createDeveloperRoom() {
  let table = setup(3)
  return (action: DeveloperAction) => {
    const { view, rooms } = table
    switch (action?.type) {
      case 'reset':
        if (!isTableSize(action.capacity)) return { error: 'Choose 3 to 6 players.' }
        table = setup(action.capacity)
        break
      case 'view':
        if (!Number.isInteger(action.seat) || !view.room.players[action.seat]) {
          return { error: 'Unknown seat.' }
        }
        view.seat = action.seat
        break
      case 'pause':
        if (typeof action.paused !== 'boolean') return { error: 'Invalid pause state.' }
        view.paused = action.paused
        break
      case 'start': {
        if (view.paused) return { error: 'Resume the room first.' }
        if (view.seat !== 0) return { error: 'Only the host can start the game.' }
        const result = rooms.start(view.room)
        if ('error' in result) return result
        break
      }
      default:
        return { error: 'Unknown developer action.' }
    }
    return table.view
  }
}

// Each connection owns a private store. No action accepts a live room code.
export function attachDeveloperRooms(io: Server<DeveloperEvents>) {
  io.of('/developer').on('connection', socket => {
    const control = createDeveloperRoom()
    socket.on('control', (action, reply) => {
      if (typeof reply === 'function') reply(control(action))
    })
  })
}
