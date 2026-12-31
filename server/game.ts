import { scheduleOfficials } from './schedule.ts'
import { buildDeck, type Card } from './deck.ts'
import { randomUUID } from 'node:crypto'
import type { RoomView } from '../src/room'

// The game's roster is fixed. Connection status stays on the lobby's live seats.
export function createGame(room: RoomView, scheduleSeed?: number) {
  const playerIds = Object.freeze(room.players.map(player => player.id))
  return {
    id: randomUUID(),
    schedule: scheduleOfficials(playerIds, scheduleSeed),
    drawPile: buildDeck(room.capacity),
    discardPile: [] as Card[],
    roster: Object.freeze({
      capacity: room.capacity,
      playerIds,
    }),
  }
}

export type Game = ReturnType<typeof createGame>
