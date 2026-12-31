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
  phase: 'Discard' | 'Declaration'
  readyOfficials: string[]
  ownDeclaration?: { cardIds: string[]; good: GoodId }
  declarationsLeft: number
  claims?: { playerId: string; count: number; good: GoodId }[]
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
export type PhaseRequest = RoundRequest & (
  | { type: 'processDeclarations' }
  | { type: 'declare'; cardIds: string[]; good: GoodId }
)
