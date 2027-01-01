import type { Game } from './game'
import { advanceDeclarations } from './declaration.ts'
import { confirmDiscard } from './discard.ts'
import { confirmReturn, decideInspection } from './inspection.ts'
import { openNextRound } from './rounds.ts'

// Play the real schedule with one-card crates, or six-card crates to reproduce
// the five-seat shortage. Only the setup advances all seats together.
export function prepareLastCrate(game: Game, final: boolean | 'penultimate', gunboats?: 'deal' | 'last') {
  const target = gunboats ? 9 : final === 'penultimate' ? game.schedule.length - 1 : final ? game.schedule.length : 1
  function check(result: { error?: string; changed?: boolean }) {
    if (!result.changed) throw new Error(result.error ?? 'Unexpected sample retry')
  }
  for (;;) {
    const round = { gameId: game.id, round: game.round }
    const { assignments } = game.schedule[game.round - 1]
    const merchants = game.players.filter(p => assignments.some(a => a.merchants.includes(p.id)))
    if (gunboats === 'deal' && game.round === target) return game.players.indexOf(merchants[0])
    for (const p of merchants) check(confirmDiscard(game, p.id, { ...round, cardIds: [] }))
    for (const p of merchants) {
      check(advanceDeclarations(game, p.id, {
        ...round, type: 'declare', cardIds: p.hand.slice(0, gunboats ? 6 : 1).map(c => c.id), good: 'tea',
      }))
    }
    for (const p of merchants) {
      if (round.round === target && p === merchants[0]) continue
      const inspectorId = assignments.find(a => a.merchants.includes(p.id))!.magistrate
      const crate = { ...round, merchantId: p.id, inspectorId }
      check(decideInspection(game, p.id, { ...crate, type: 'decide', decision: 'pass' }))
      check(confirmReturn(game, p.id, { ...crate, type: 'return' }))
    }
    if (round.round === target) return game.players.indexOf(merchants[0])
    if (!openNextRound(game, round.round)) throw new Error('Could not advance sample round')
  }
}
