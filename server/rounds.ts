import { verifyGame, type Game } from './game.ts'
import type { Inspection } from './inspection'
import { drawCard } from './supply.ts'
import { finalScores } from './scoring.ts'

// Every completion path runs here, including debts and bribes settled on the
// merchant's own phone.
export function markReturned(game: Game, record: Inspection) {
  if (record.returnedAt !== undefined) return
  record.returnedAt = Date.now()
  const { assignments } = game.schedule[game.round - 1]
  if (!assignments.every(a => a.merchants.every(id => game.inspections.get(id)?.returnedAt !== undefined))) return

  for (const { magistrate } of assignments) {
    game.players.find(p => p.id === magistrate)!.turnsServed++
  }
  game.discardHistory.set(game.round, game.discardChoices)
  const finished = game.gunboats || game.players.every(p => p.turnsServed === 3)
  game.roundEnd = finished ? 'finished' : 'next'
  if (finished) game.scores = finalScores(game)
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
  while (game.players.some(p => p.hand.length < 6)) {
    for (const player of game.players) {
      if (player.hand.length === 6) continue
      player.hand.push(drawCard(game))
    }
  }
  game.phase = 'Discard'
  verifyGame(game)
  return true
}
