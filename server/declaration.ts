import { copiesFor, goods } from '../src/goods.ts'
import type { DeclarationRequest } from '../src/phone'
import type { Game } from './game'

export function advanceDeclarations(game: Game, playerId: string, request: DeclarationRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This action belongs to a different round.' }
  }
  if (request.type !== 'declare' || game.phase === 'Discard') return { error: 'Declarations are closed.' }
  const player = game.players.find(p => p.id === playerId)
  if (!player || !game.discardChoices.has(playerId)) return { error: 'Only merchants can declare goods.' }
  const { cardIds, good } = request
  if (!goods.some(g => g.id === good && g.category === 'legal' && copiesFor(g, game.roster.capacity))) {
    return { error: 'Choose an available legal good.' }
  }
  if (!Array.isArray(cardIds) || cardIds.length < 1 || cardIds.length > 6 || new Set(cardIds).size !== cardIds.length) {
    return { error: 'Pack one to six different cards.' }
  }
  const previous = game.declarations.get(playerId)
  if (previous) {
    if (previous.good === good && previous.cardIds.length === cardIds.length &&
      previous.cardIds.every(id => cardIds.includes(id))) return { changed: false }
    return { error: 'Your declaration is already confirmed.' }
  }
  if (game.phase !== 'Declaration') return { error: 'Declarations are closed.' }
  // A reshuffle can return a previously discarded card to the same hand.
  const packed = player.hand.filter(c => cardIds.includes(c.id))
  if (packed.length !== cardIds.length) return { error: 'Pack only cards in your current hand.' }
  game.declarations.set(playerId, { cardIds: packed.map(c => c.id), good })
  if (game.declarations.size === game.discardChoices.size) game.phase = 'Inspection'
  return { changed: true }
}
