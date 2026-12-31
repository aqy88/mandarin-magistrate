import { buildDeck, type Card } from './deck.ts'
import { randomUUID } from 'node:crypto'
import type { RoomView } from '../src/room'

// The game's roster is fixed. Connection status stays on the lobby's live seats.
export function createGame(room: RoomView) {
  return {
    id: randomUUID(),
    drawPile: buildDeck(room.capacity),
    discardPile: [] as Card[],
    roster: Object.freeze({
      capacity: room.capacity,
      playerIds: Object.freeze(room.players.map(player => player.id)),
    }),
  }
}

export type Game = ReturnType<typeof createGame>
