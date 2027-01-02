import { randomInt, randomUUID } from 'node:crypto'
import type { NoticeRequest } from '../src/phone'
import type { Game } from './game'
import { nextState, shuffled } from './shuffle.ts'

// Keep the replay cursor on this game, never in shared module state.
function nextSupplyState(game: Game) {
  if (game.supplyState === undefined) return
  return game.supplyState = nextState(game.supplyState)
}

function replenish(game: Game) {
  if (game.drawPile.length || game.gunboats) return
  if (game.discardPile.length) {
    game.drawPile = shuffled(game.discardPile, nextSupplyState(game))
    game.discardPile = []
  } else {
    game.gunboats = true
  }
}

// Each position in the original deck has equal weight, including repeated goods.
// The UUID and public shape of an extra card are identical to a regular draw.
export function drawCard(game: Game, pick?: (size: number) => number) {
  replenish(game)
  if (game.gunboats) {
    const deck = game.opening.deck
    const state = nextSupplyState(game)
    const index = pick ? pick(deck.length) : state === undefined
      ? randomInt(deck.length) : Math.floor(state / 2 ** 32 * deck.length)
    const extra = { id: randomUUID(), good: deck[index].good }
    game.extras.push(extra)
    return extra
  }
  const card = game.drawPile.pop()!
  replenish(game) // Even an exact fill can be the last ordinary draw.
  return card
}

// The final scheduled round gets the same dispatch as an early shortage.
// Only a real shortage changes how cards are drawn.
export function isFinalRound(game: Game) {
  return game.gunboats || game.round === game.schedule.length
}

export function acknowledgeNotice(game: Game, id: string, request: NoticeRequest) {
  if (request?.gameId !== game.id || !isFinalRound(game) || game.reviews.has(id) || !game.roster.playerIds.includes(id)) {
    return { error: 'No Gunboats announcement for this seat.' }
  }
  if (game.noticeSeen.has(id)) return { changed: false }
  game.noticeSeen.add(id)
  return { changed: true }
}
