import type { RoundRequest } from '../src/phone'
import type { Game } from './game'
import { phoneView } from './phone.ts'
import { openNextRound } from './rounds.ts'

// The first tap deals once. Preserve only the filtered view each other seat
// was already entitled to see, including across refresh and reconnect.
export function advanceRound(game: Game, id: string, request: RoundRequest) {
  if (request?.gameId !== game.id || !game.roster.playerIds.includes(id)) {
    return { error: 'This seat is not in that game.' }
  }
  if (!Number.isInteger(request.round) || request.round < 1) {
    return { error: 'That round cannot advance.' }
  }
  const review = game.reviews.get(id)
  if (review?.round === request.round) {
    game.reviews.delete(id)
    return { changed: true }
  }
  if (request.round === game.round - 1 && !review) return { changed: false }
  if (review || request.round !== game.round || game.roundEnd !== 'next') {
    return { error: 'That round cannot advance.' }
  }
  for (const other of game.roster.playerIds) {
    if (other !== id && !game.reviews.has(other)) game.reviews.set(other, phoneView(game, other))
  }
  openNextRound(game, request.round)
  return { changed: true }
}
