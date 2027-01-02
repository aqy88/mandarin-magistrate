import { inspectorBusy, readyForReturn } from './inspection.ts'
import { isFinalRound } from './supply.ts'
import type { Game } from './game'
import type { Card } from './deck'
import type { PhoneView, WarehouseSummary } from '../src/phone'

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
      const completed = [...game.inspections.values()].filter(i => i.returnedAt !== undefined).length
      // Only the owner's summary receives arrivals. Match card IDs so existing
      // copies of the same good never contribute to the new count.
      const arrivals = new Set(ownDeclaration.cardIds)
      let payment: WarehouseSummary['payment']
      if (record.decision === 'inspect' && record.payment?.state === 'paid') {
        const { silver, goodsValue, cardIds } = record.payment
        const { kind, amount } = record.result
        if (kind === 'compensation') cardIds.forEach(id => arrivals.add(id))
        payment = { kind, silver, goodsValue, forgiven: Math.max(0, amount - silver - goodsValue) }
      }
      const added = (cards: Card[]) => cards.filter(c => arrivals.has(c.id)).map(c => c.good)
      inspection = {
        state: 'returned', ...(payment && { payment }), remaining: game.declarations.size - completed,
        highlights: game.scores
          ? { faceUp: added([...player.warehouse.faceUp, ...player.warehouse.faceDown]), faceDown: [] }
          : { faceUp: added(player.warehouse.faceUp), faceDown: added(player.warehouse.faceDown) },
      }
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
  // Only officials get the table's claims. Decisions stay on the individual crate.
  const claims = official && game.phase === 'Inspection' ? game.players.flatMap(({ id }) => {
    const claim = game.declarations.get(id)
    const record = game.inspections.get(id)
    const complete = record?.returnedAt !== undefined
    const transfer = complete && record?.inspectorId === playerId ? record.transfer : undefined
    return claim ? [{
      playerId: id, count: claim.cardIds.length, good: claim.good, complete,
      ...(transfer && { transfer: { ...transfer, goods: [...transfer.goods] } }),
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
    officials: assignments.map(({ magistrate, role }) => ({ id: magistrate, role })),
    inspectorId,
    merchantIds: official?.merchants.slice() ?? [],
  }
}
