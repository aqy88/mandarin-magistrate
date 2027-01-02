import { inspectorBusy, readyForReturn } from './inspection.ts'
import { isFinalRound } from './supply.ts'
import type { Game } from './game'
import { actionReport, netChange, returnedReport } from './reports.ts'
import type { PhoneView } from '../src/phone'

// Construct the payload explicitly. No game, replay or player object crosses the wire.
export function phoneView(game: Game, playerId: string): PhoneView {
  const review = game.reviews.get(playerId)
  // The first advance deals for everyone, but each seat enters the round separately.
  if (review) return review
  const notice = isFinalRound(game) && !game.scores && !game.noticeSeen.has(playerId)
  const player = game.players.find(p => p.id === playerId)
  if (!player) throw new Error('Unknown game seat')
  const { assignments } = game.schedule[game.round - 1]
  const official = assignments.find(a => a.magistrate === playerId)
  const waiting = game.players.length - assignments.length - game.discardChoices.size
  const ownDeclaration = game.declarations.get(playerId)
  const inspectorId = assignments.find(a => a.merchants.includes(playerId))?.magistrate
  let inspection: PhoneView['inspection']
  if (game.phase === 'Inspection') {
    for (const [merchantId, record] of game.inspections) {
      if (record.decision !== 'inspect' || record.payment?.state !== 'pending') continue
      if (playerId !== merchantId && playerId !== record.inspectorId) continue
      inspection = {
        state: 'payment', merchantId, inspectorId: record.inspectorId,
        payerId: record.payment.payerId, silver: record.payment.silver, amount: record.result.amount,
      }
      break
    }
  }
  if (!inspection && game.phase === 'Inspection' && inspectorId && ownDeclaration) {
    const record = game.inspections.get(playerId)
    if (!record) {
      inspection = { state: inspectorBusy(game, inspectorId) ? 'busy' : 'available' }
    } else if (record.returnedAt !== undefined) {
      inspection = returnedReport(game, playerId)
    } else if (readyForReturn(record)) {
      inspection = { state: 'returning' }
    } else if (record.decision === 'inspect') {
      inspection = { state: 'revealed', cards: [...record.cards], result: structuredClone(record.result) }
    } else if (record.decision === 'bribe') {
      inspection = { state: 'bribe', ...(record.disclosure && { disclosure: { ...record.disclosure } }) }
    }
  }
  // This exception never changes the ordinary Trade Ledger payload. Send only
  // the assigned inspector the inventory, and only while the bribe is open.
  let warehouseInspection: PhoneView['warehouseInspection']
  for (const merchantId of official?.merchants ?? []) {
    const record = game.inspections.get(merchantId)
    if (record?.decision !== 'bribe' || !record.disclosure?.open || record.returnedAt !== undefined) continue
    const stock = game.players.find(p => p.id === merchantId)!.warehouse
    warehouseInspection = { merchantId, version: record.disclosure.version,
      cards: [...stock.faceUp, ...stock.faceDown].map(c => c.good) }
    break
  }
  // Both officials see the table's claims. Until return the decision stays private.
  const claims = official && game.phase === 'Inspection' ? game.players.flatMap(({ id }) => {
    const claim = game.declarations.get(id)
    const record = game.inspections.get(id)
    const complete = record?.returnedAt !== undefined
    return claim ? [{
      playerId: id, count: claim.cardIds.length, good: claim.good, complete,
      ...(complete && {
        report: actionReport(record, record.inspectorId === playerId ? 'inspector' : 'other'),
        net: netChange([record], 'other'),
      }),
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
    totalRounds: game.gunboats ? game.round : game.schedule.length,
    phase: game.phase,
    roundEnd: game.roundEnd,
    ...(warehouseInspection && { warehouseInspection }),
    ...(isFinalRound(game) && { finalRound: true }),
    ...(game.gunboats && { gunboats: true }),
    ...(notice && { gunboatNotice: true }),
    ...(game.scores && { scores: game.scores }),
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
      faceUp: (game.scores ? [...warehouse.faceUp, ...warehouse.faceDown] : warehouse.faceUp).map(card => card.good),
      hiddenCount: game.scores ? 0 : warehouse.faceDown.length,
      ...(!game.scores && id === playerId && inspection?.state !== 'returning' && { ownHidden: warehouse.faceDown.map(card => card.good) }),
    })),
    balances: game.players.map(({ id, silver }) => ({ id, silver })),
    officials: assignments.map(({ magistrate, role, merchants }) => {
      const completed = official ? merchants.flatMap(id => {
        const record = game.inspections.get(id)
        return record?.returnedAt !== undefined ? [record] : []
      }) : []
      return { id: magistrate, role,
        ...(completed.length && { net: netChange(completed, 'official', magistrate === playerId) }) }
    }),
    inspectorId,
    merchantIds: official?.merchants.slice() ?? [],
  }
}
