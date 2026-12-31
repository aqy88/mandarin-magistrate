import { decisions, type Decision, type InspectionRequest } from '../src/phone.ts'
import type { Game } from './game'

// Keyed by the merchant's seat for this round. A decision alone never returns a crate.
export type Inspection = {
  inspectorId: string
  decision: Decision
  returned: boolean
}

export function inspectorBusy(game: Game, inspectorId: string) {
  return Array.from(game.inspections.values()).some(record =>
    record.inspectorId === inspectorId && !record.returned)
}

export function decideInspection(game: Game, seatId: string, request: InspectionRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This decision belongs to a different round.' }
  }
  if (game.phase !== 'Inspection') return { error: 'Inspections are closed.' }
  if (request.type !== 'decide' || !decisions.includes(request.decision)) {
    return { error: 'Choose a valid inspection decision.' }
  }
  // The official operates the merchant's phone. Both IDs in the request are
  // assertions about the displayed crate, never authority to act for another seat.
  if (request.merchantId !== seatId || !game.declarations.has(seatId)) {
    return { error: 'Use the phone of the merchant who declared this crate.' }
  }
  const assignment = game.schedule[game.round - 1].assignments.find(a => a.merchants.includes(seatId))
  if (!assignment || assignment.magistrate !== request.inspectorId) {
    return { error: 'This inspector is not assigned to your crate.' }
  }
  const inspectorId = assignment.magistrate
  const prior = game.inspections.get(seatId)
  if (prior) {
    if (prior.decision === request.decision && prior.inspectorId === inspectorId) return { changed: false }
    return { error: 'The decision for this crate is already final.' }
  }
  // Keep the check and write synchronous. Both sockets use the same in-memory game.
  if (inspectorBusy(game, inspectorId)) return { error: 'Your inspector is handling another crate.' }
  game.inspections.set(seatId, { inspectorId, decision: request.decision, returned: false })
  return { changed: true }
}
