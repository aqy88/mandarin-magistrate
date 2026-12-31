import type { DiscardRequest } from '../src/phone.ts'
import { verifyGame, type Game } from './game.ts'

// Only the authenticated seat can commit. A retry can acknowledge, never revise.
export function confirmDiscard(game: Game, playerId: string, request: DiscardRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This choice belongs to a different round.' }
  }
  const player = game.players.find(p => p.id === playerId)
  const officials = game.schedule[game.round - 1].assignments
  if (!player || !officials.some(a => a.merchants.includes(playerId))) {
    return { error: 'Only merchants can discard.' }
  }
  const ids = request.cardIds
  if (!Array.isArray(ids) || ids.length > 5 || new Set(ids).size !== ids.length) {
    return { error: 'Choose up to five different cards.' }
  }
  const previous = game.discardChoices.get(playerId)
  if (previous) {
    if (previous.length === ids.length && previous.every(id => ids.includes(id))) {
      return { changed: false }
    }
    return { error: 'Your choice is already confirmed.' }
  }
  if (game.phase !== 'Discard') return { error: 'The discard phase has ended.' }
  const selected = player.hand.filter(card => ids.includes(card.id))
  if (selected.length !== ids.length) return { error: 'Choose cards from your hand.' }

  // Only commit the choice. The cards remain in hand until exchange resolution.
  game.discardChoices.set(playerId, selected.map(card => card.id))
  verifyGame(game)
  return { changed: true }
}
