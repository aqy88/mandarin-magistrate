import type { GoodId } from './goods'
import type { Assignment } from './schedule'

export type WarehouseView = {
  playerId: string
  faceUp: GoodId[]
  hiddenCount: number
  ownHidden?: GoodId[]
}

// This is the entire game payload a single phone may receive.
export type PhoneView = {
  gameId: string
  playerId: string
  round: number
  phase: 'Discard' | 'Declaration' | 'Inspection'
  ownDeclaration?: { cardIds: string[]; good: GoodId }
  inspection?: { state: 'available' | 'busy' } | { state: 'decided'; decision: Decision }
  claims?: { playerId: string; count: number; good: GoodId; complete: boolean }[]
  ownDiscard?: { good: GoodId; slot: number }[]
  waiting: number
  redrawing: boolean
  discardReport?: { playerId: string; goods: GoodId[] }[]
  hand: { id: string; good: GoodId }[]
  warehouses: WarehouseView[]
  balances: { id: string; silver: number }[]
  officials: { id: string; role: Assignment['role'] }[]
  inspectorId?: string
  merchantIds: string[]
}

export type RoundRequest = { gameId: string; round: number }
export type DiscardRequest = RoundRequest & { cardIds: string[] }
export type DeclarationRequest = RoundRequest & { type: 'declare'; cardIds: string[]; good: GoodId }

export const decisions = ['pass', 'inspect', 'bribe'] as const
export type Decision = typeof decisions[number]
export type InspectionRequest = RoundRequest & {
  type: 'decide'
  merchantId: string
  inspectorId: string
  decision: Decision
}
export type PhaseRequest = DeclarationRequest | InspectionRequest
