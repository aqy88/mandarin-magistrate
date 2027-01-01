import type { DiscardRequest, RoundRequest } from '../src/phone.ts'
import { verifyGame, type Game } from './game.ts'
import { shuffled } from './shuffle.ts'

export function recycleIfEmpty(game: Game) {
  if (!game.drawPile.length && game.discardPile.length) {
    game.drawPile = shuffled(game.discardPile)
    game.discardPile = []
  }
}

// Resolve once in roster order, never in the order confirmations arrived.
// All batches enter the pile first, so even an empty deck can cover the exchange.
function exchangeCards(game: Game) {
  const swaps = game.players.flatMap(player =>
    (game.discardChoices.get(player.id) ?? []).map(({ card, slot }) => ({ player, card, slot })))

  game.discardPile.push(...swaps.map(swap => swap.card))
  recycleIfEmpty(game)
  for (const { player, slot } of swaps) {
    game.pendingRedraws.add(player.id)
    player.hand[slot] = game.drawPile.pop()!
    recycleIfEmpty(game)
  }
  if (!game.pendingRedraws.size) game.phase = 'Declaration'
}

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
    if (previous.length === ids.length && previous.every(({ card }) => ids.includes(card.id))) {
      return { changed: false }
    }
    return { error: 'Your choice is already confirmed.' }
  }
  if (game.phase !== 'Discard') return { error: 'The discard phase has ended.' }
  const selected = player.hand.flatMap((card, slot) => ids.includes(card.id) ? [{ card, slot }] : [])
  if (selected.length !== ids.length) return { error: 'Choose cards from your hand.' }

  game.discardChoices.set(playerId, selected)
  if (game.discardChoices.size === game.players.length - officials.length) exchangeCards(game)
  verifyGame(game)
  return { changed: true }
}

// Only the last landing needs a table-wide update. Duplicate or stale messages
// cannot acknowledge a different merchant or change any cards.
export function redrawLanded(game: Game, playerId: string, request: RoundRequest) {
  if (request?.gameId !== game.id || request.round !== game.round ||
    !game.pendingRedraws.delete(playerId) || game.pendingRedraws.size) return false
  game.phase = 'Declaration'
  return true
}

// A suspended browser may never finish an animation. The deal itself is final.
export function watchRedraws(game: Game, notify: () => void) {
  const round = game.round
  setTimeout(() => {
    if (game.round !== round || !game.pendingRedraws.size) return
    game.pendingRedraws.clear()
    game.phase = 'Declaration'
    notify()
  }, 3000).unref()
}
