import { randomInt, randomUUID } from 'node:crypto'
import type { NoticeRequest } from '../src/phone'
import type { Game } from './game'
import { shuffled } from './shuffle.ts'

function replenish(game: Game) {
  if (game.drawPile.length || game.gunboats) return
  if (game.discardPile.length) {
    game.drawPile = shuffled(game.discardPile)
    game.discardPile = []
  } else {
    game.gunboats = true
  }
}

// Each position in the original deck has equal weight, including repeated goods.
// The UUID and public shape of an extra card are identical to a regular draw.
export function drawCard(game: Game, pick: (size: number) => number = randomInt) {
  replenish(game)
  if (game.gunboats) {
    const deck = game.opening.deck
    const extra = { id: randomUUID(), good: deck[pick(deck.length)].good }
    game.extras.push(extra)
    return extra
  }
  const card = game.drawPile.pop()!
  replenish(game) // Even an exact fill can be the last ordinary draw.
  return card
}

export function acknowledgeNotice(game: Game, id: string, request: NoticeRequest) {
  if (request?.gameId !== game.id || !game.gunboats || !game.roster.playerIds.includes(id)) {
    return { error: 'No Gunboats announcement for this seat.' }
  }
  if (game.noticeSeen.has(id)) return { changed: false }
  game.noticeSeen.add(id)
  return { changed: true }
}
