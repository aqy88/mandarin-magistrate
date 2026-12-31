import { goods, type GoodId } from '../src/goods.ts'
import { decisions, type InspectionRequest, type InspectionResult, type ReturnRequest } from '../src/phone.ts'
import type { Card } from './deck'
import type { Game } from './game'

// Keyed by the merchant's seat for this round. A decision alone never returns a crate.
export type Inspection = {
  inspectorId: string
  returnedAt?: number
} & (
  | { decision: 'inspect'; cards: readonly GoodId[]; result: InspectionResult }
  | { decision: 'pass' | 'bribe' }
)

export function inspectorBusy(game: Game, inspectorId: string) {
  return Array.from(game.inspections.values()).some(record =>
    record.inspectorId === inspectorId && record.returnedAt === undefined)
}

function validateCrate(game: Game, seatId: string, request: InspectionRequest | ReturnRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This decision belongs to a different round.' }
  }
  if (game.phase !== 'Inspection') return { error: 'Inspections are closed.' }
  // The official operates the merchant's phone. Both IDs in the request are
  // assertions about the displayed crate, never authority to act for another seat.
  if (request.merchantId !== seatId || !game.declarations.has(seatId)) {
    return { error: 'Use the phone of the merchant who declared this crate.' }
  }
  const assignment = game.schedule[game.round - 1].assignments.find(a => a.merchants.includes(seatId))
  if (!assignment || assignment.magistrate !== request.inspectorId) {
    return { error: 'This inspector is not assigned to your crate.' }
  }
  return { inspectorId: assignment.magistrate }
}

export function decideInspection(game: Game, seatId: string, request: InspectionRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const { inspectorId } = assignment
  if (request.type !== 'decide' || !decisions.includes(request.decision)) {
    return { error: 'Choose a valid inspection decision.' }
  }
  const prior = game.inspections.get(seatId)
  if (prior) {
    if (prior.decision === request.decision && prior.inspectorId === inspectorId) return { changed: false }
    return { error: 'The decision for this crate is already final.' }
  }
  // Keep the check and write synchronous. Both sockets use the same in-memory game.
  if (inspectorBusy(game, inspectorId)) return { error: 'Your inspector is handling another crate.' }
  const player = game.players.find(p => p.id === seatId)!
  const { cardIds, good: declared } = game.declarations.get(seatId)!
  const packed = cardIds.map(id => player.hand.find(c => c.id === id)).filter(c => c !== undefined)
  if (!packed.length || new Set(packed).size !== cardIds.length) {
    return { error: 'The packed cards do not match the locked crate.' }
  }
  if (request.decision === 'inspect') {
    const admitted = packed.filter(c => c.good === declared)
    const confiscated = packed.filter(c => c.good !== declared)
    const caught = confiscated.length > 0
    const chargeable = caught ? confiscated : admitted
    const result: InspectionResult = {
      kind: caught ? 'fine' : 'compensation',
      amount: chargeable.reduce((sum, card) => sum + goods.find(g => g.id === card.good)!.penalty, 0),
      admitted: admitted.map(c => c.good),
      confiscated: confiscated.map(c => c.good),
    }
    // Commit the card moves and verdict together. Reconnects only read this record.
    admitCrate(player, packed, admitted)
    game.discardPile.push(...confiscated)
    game.inspections.set(seatId, { inspectorId, decision: 'inspect', cards: packed.map(c => c.good), result })
  } else {
    if (request.decision === 'pass') admitCrate(player, packed)
    game.inspections.set(seatId, { inspectorId, decision: request.decision })
  }
  return { changed: true }
}

// Packing reserves cards in the hand. Admission moves the actual cards, leaving
// the original declaration as a read-only record for the overview and retries.
function admitCrate(player: Game['players'][number], packed: Card[], admitted = packed) {
  player.hand = player.hand.filter(card => !packed.includes(card))
  for (const card of admitted) {
    const good = goods.find(g => g.id === card.good)!
    const side = good.category === 'legal' ? 'faceUp' : 'faceDown'
    player.warehouse[side].push(card)
  }
}

export function confirmReturn(game: Game, seatId: string, request: ReturnRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const { inspectorId } = assignment
  const record = game.inspections.get(seatId)
  if (request.type !== 'return' || record?.decision !== 'pass' || record.inspectorId !== inspectorId) {
    return { error: 'This crate is not ready for return.' }
  }
  if (record.returnedAt !== undefined) return { changed: false }
  record.returnedAt = Date.now()
  return { changed: true }
}
