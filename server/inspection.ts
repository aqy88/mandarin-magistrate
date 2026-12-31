import { goods } from '../src/goods.ts'
import { decisions, type Decision, type InspectionRequest, type ReturnRequest } from '../src/phone.ts'
import type { Game } from './game'

// Keyed by the merchant's seat for this round. A decision alone never returns a crate.
export type Inspection = {
  inspectorId: string
  decision: Decision
  returnedAt?: number
}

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
  if (request.decision === 'pass' && !admitCrate(game, seatId)) {
    return { error: 'The packed cards do not match the locked crate.' }
  }
  game.inspections.set(seatId, { inspectorId, decision: request.decision })
  return { changed: true }
}

// Packing reserves cards in the hand. Admission moves the actual cards, leaving
// the original declaration as a read-only record for the overview and retries.
function admitCrate(game: Game, seatId: string) {
  const player = game.players.find(p => p.id === seatId)!
  const { cardIds } = game.declarations.get(seatId)!
  const packed = player.hand.filter(card => cardIds.includes(card.id))
  if (!packed.length || packed.length !== cardIds.length) return false
  player.hand = player.hand.filter(card => !cardIds.includes(card.id))
  for (const card of packed) {
    const good = goods.find(g => g.id === card.good)!
    const side = good.category === 'legal' ? 'faceUp' : 'faceDown'
    player.warehouse[side].push(card)
  }
  return true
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
