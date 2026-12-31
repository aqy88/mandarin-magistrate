import { copiesFor, goods } from '../src/goods.ts'
import type { PhaseRequest } from '../src/phone'
import type { Game } from './game'

export function advanceDeclarations(game: Game, playerId: string, request: PhaseRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This action belongs to a different round.' }
  }
  const { assignments } = game.schedule[game.round - 1]
  if (request.type === 'processDeclarations') {
    if (!assignments.some(a => a.magistrate === playerId)) return { error: 'Only officials can proceed.' }
    if (game.readyOfficials.has(playerId)) return { changed: false }
    if (game.phase !== 'Discard' || game.discardChoices.size !== game.players.length - assignments.length) {
      return { error: 'Wait for all merchants to confirm discards.' }
    }
    game.readyOfficials.add(playerId)
    if (game.readyOfficials.size === assignments.length) game.phase = 'Declaration'
    return { changed: true }
  }

  if (request.type !== 'declare' || game.phase !== 'Declaration') return { error: 'Declarations are closed.' }
  const player = game.players.find(p => p.id === playerId)
  const discarded = game.discardChoices.get(playerId)
  if (!player || !discarded) return { error: 'Only merchants can declare goods.' }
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
  // Until exchanges are enabled, only retained cards can be packed. This records
  // a private choice without moving or duplicating a playable card.
  const packed = player.hand.filter(c => cardIds.includes(c.id) && !discarded.some(d => d.id === c.id))
  if (packed.length !== cardIds.length) return { error: 'Pack only cards you kept.' }
  game.declarations.set(playerId, { cardIds: packed.map(c => c.id), good })
  return { changed: true }
}
