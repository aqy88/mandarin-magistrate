import { verifyGame, type Game } from './game.ts'
import type { Inspection } from './inspection'
import { recycleIfEmpty } from './discard.ts'

// Every completion path runs here, including debts and bribes settled on the
// merchant's own phone. Keep the final views available during the intermission.
export function markReturned(game: Game, record: Inspection) {
  if (record.returnedAt !== undefined) return
  record.returnedAt = Date.now()
  const { assignments } = game.schedule[game.round - 1]
  if (!assignments.every(a => a.merchants.every(id => game.inspections.get(id)?.returnedAt !== undefined))) return

  for (const { magistrate } of assignments) {
    game.players.find(p => p.id === magistrate)!.turnsServed++
  }
  game.discardHistory.set(game.round, game.discardChoices)
  const needed = game.players.reduce((total, p) => total + 6 - p.hand.length, 0)
  // Until Gunboats (M23), never deal a partial round or create phantom cards.
  game.roundEnd = game.players.every(p => p.turnsServed === 3) ? 'finished'
    : needed > game.drawPile.length + game.discardPile.length ? 'shortage' : 'next'
}

export function openNextRound(game: Game, completedRound: number) {
  if (game.round !== completedRound || game.roundEnd !== 'next') return false
  game.round++
  game.roundEnd = undefined
  game.discardChoices = new Map()
  game.pendingRedraws.clear()
  game.declarations.clear()
  game.inspections.clear()
  // One card per eligible seat per pass, just like the opening deal.
  recycleIfEmpty(game)
  while (game.players.some(p => p.hand.length < 6)) {
    for (const player of game.players) {
      if (player.hand.length === 6) continue
      player.hand.push(game.drawPile.pop()!)
      recycleIfEmpty(game)
    }
  }
  game.phase = 'Discard'
  verifyGame(game)
  return true
}

export const intermissionMs = 8000

export function scheduleNextRound(game: Game, notify: () => void) {
  if (game.roundEnd !== 'next') return
  const round = game.round
  return setTimeout(() => {
    if (openNextRound(game, round)) notify()
  }, intermissionMs).unref()
}
