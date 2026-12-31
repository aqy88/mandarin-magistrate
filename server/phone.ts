import type { Game } from './game'
import type { PhoneView } from '../src/phone'

// Construct the payload explicitly. No game, replay or player object crosses the wire.
export function phoneView(game: Game, playerId: string): PhoneView {
  const player = game.players.find(p => p.id === playerId)
  if (!player) throw new Error('Unknown game seat')
  const { assignments } = game.schedule[game.round - 1]
  return {
    gameId: game.id,
    playerId,
    round: game.round,
    phase: game.phase,
    confirmedIds: game.discardChoices.get(playerId)?.slice(),
    waiting: game.players.length - assignments.length - game.discardChoices.size,
    hand: player.hand.map(({ id, good }) => ({ id, good })),
    balances: game.players.map(({ id, silver }) => ({ id, silver })),
    officials: assignments.map(({ magistrate, role }) => ({ id: magistrate, role })),
    inspectorId: assignments.find(a => a.merchants.includes(playerId))?.magistrate,
    merchantIds: assignments.find(a => a.magistrate === playerId)?.merchants.slice() ?? [],
  }
}
