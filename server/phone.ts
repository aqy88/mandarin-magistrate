import { inspectorBusy, readyForReturn } from './inspection.ts'
import type { Game } from './game'
import type { Card } from './deck'
import type { PhoneView } from '../src/phone'

// Construct the payload explicitly. No game, replay or player object crosses the wire.
export function phoneView(game: Game, playerId: string): PhoneView {
  const player = game.players.find(p => p.id === playerId)
  if (!player) throw new Error('Unknown game seat')
  const { assignments } = game.schedule[game.round - 1]
  const official = assignments.find(a => a.magistrate === playerId)
  const waiting = game.players.length - assignments.length - game.discardChoices.size
  const ownDeclaration = game.declarations.get(playerId)
  const inspectorId = assignments.find(a => a.merchants.includes(playerId))?.magistrate
  let inspection: PhoneView['inspection']
  if (game.phase === 'Inspection' && inspectorId && ownDeclaration) {
    const record = game.inspections.get(playerId)
    if (!record) {
      inspection = { state: inspectorBusy(game, inspectorId) ? 'busy' : 'available' }
    } else if (record.returnedAt !== undefined) {
      const completed = [...game.inspections.values()].filter(i => i.returnedAt !== undefined).length
      // Only the owner's summary receives arrivals. Match card IDs so existing
      // copies of the same good never contribute to the new count.
      const added = (cards: Card[]) => cards.filter(c => ownDeclaration.cardIds.includes(c.id)).map(c => c.good)
      inspection = {
        state: 'returned', remaining: game.declarations.size - completed,
        highlights: { faceUp: added(player.warehouse.faceUp), faceDown: added(player.warehouse.faceDown) },
      }
    } else if (readyForReturn(record)) {
      inspection = { state: 'returning' }
    } else if (record.decision === 'inspect') {
      inspection = { state: 'revealed', cards: [...record.cards], result: structuredClone(record.result) }
    } else if (record.decision === 'bribe') {
      inspection = { state: 'decided', decision: record.decision }
    }
  }
  // Only officials get the table's claims. Decisions stay on the individual crate.
  const claims = official && game.phase === 'Inspection' ? game.players.flatMap(({ id }) => {
    const claim = game.declarations.get(id)
    return claim ? [{
      playerId: id, count: claim.cardIds.length, good: claim.good,
      complete: game.inspections.get(id)?.returnedAt !== undefined,
    }] : []
  }) : undefined
  // Both officials see every merchant in seat order, including Keep All.
  const discardReport = official && waiting === 0
    ? game.players.flatMap(({ id }) => {
        const batch = game.discardChoices.get(id)
        return batch ? [{ playerId: id, goods: batch.map(({ card }) => card.good) }] : []
      })
    : undefined
  return {
    gameId: game.id,
    playerId,
    round: game.round,
    phase: game.phase,
    ownDeclaration: inspection?.state === 'returned' ? undefined : ownDeclaration && { good: ownDeclaration.good, cardIds: [...ownDeclaration.cardIds] },
    inspection,
    claims,
    ownDiscard: game.discardChoices.get(playerId)?.map(({ card, slot }) => ({ good: card.good, slot })),
    waiting,
    redrawing: game.pendingRedraws.size > 0,
    discardReport,
    hand: player.hand.map(({ id, good }) => ({ id, good })),
    warehouses: game.players.map(({ id, warehouse }) => ({
      playerId: id,
      faceUp: warehouse.faceUp.map(card => card.good),
      hiddenCount: warehouse.faceDown.length,
      ...(id === playerId && inspection?.state !== 'returning' && { ownHidden: warehouse.faceDown.map(card => card.good) }),
    })),
    balances: game.players.map(({ id, silver }) => ({ id, silver })),
    officials: assignments.map(({ magistrate, role }) => ({ id: magistrate, role })),
    inspectorId,
    merchantIds: official?.merchants.slice() ?? [],
  }
}
