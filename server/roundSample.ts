import type { Game } from './game'
import { advanceDeclarations } from './declaration.ts'
import { confirmDiscard } from './discard.ts'
import { confirmReturn, decideInspection } from './inspection.ts'
import { openNextRound } from './rounds.ts'

// Exercise actual rounds, including credit and refills. Skip only the display
// delay in the setup. Leave the first merchant's crate for the tester.
export function prepareLastCrate(game: Game, final: boolean) {
  const target = final ? game.schedule.length : 1
  function check(result: { error?: string; changed?: boolean }) {
    if (!result.changed) throw new Error(result.error ?? 'Unexpected sample retry')
  }
  for (;;) {
    const round = { gameId: game.id, round: game.round }
    const { assignments } = game.schedule[game.round - 1]
    const merchants = game.players.filter(p => assignments.some(a => a.merchants.includes(p.id)))
    for (const p of merchants) check(confirmDiscard(game, p.id, { ...round, cardIds: [] }))
    for (const p of merchants) {
      check(advanceDeclarations(game, p.id, {
        ...round, type: 'declare', cardIds: [p.hand[0].id], good: 'tea',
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
