import type { GoodId } from './goods'
import type { Assignment } from './schedule'

export type WarehouseView = {
  playerId: string
  faceUp: GoodId[]
  hiddenCount: number
  ownHidden?: GoodId[]
}

export type Score = {
  playerId: string
  rank: number
  coins: number
  value: number
  honors: { good: GoodId; silver: number; place: 1 | 2; tied: boolean }[]
  total: number
}

// This is the entire game payload a single phone may receive.
export type PhoneView = {
  gameId: string
  playerId: string
  round: number
  totalRounds: number
  roundEnd?: 'next' | 'finished'
  gunboats?: boolean
  finalRound?: boolean
  gunboatNotice?: boolean
  warehouseInspection?: { merchantId: string; version: number; cards: GoodId[] }
  scores?: Score[]
  phase: 'Discard' | 'Declaration' | 'Inspection'
  ownDeclaration?: { cardIds: string[]; good: GoodId }
  inspection?: InspectionChoice | { state: 'bribe'; disclosure?: { version: number; open: boolean } } | DebtView | { state: 'revealed'; cards: GoodId[]; result: InspectionResult } | { state: 'returning' } | ReturnedReport
  claims?: { playerId: string; count: number; good: GoodId; complete: boolean; report?: ActionReport; net?: NetChange }[]
  ownDiscard?: { good: GoodId; slot: number }[]
  waiting: number
  redrawing: boolean
  discardReport?: { playerId: string; goods: GoodId[] }[]
  hand: { id: string; good: GoodId }[]
  warehouses: WarehouseView[]
  balances: { id: string; silver: number }[]
  officials: { id: string; role: Assignment['role']; net?: NetChange }[]
  inspectorId?: string
  merchantIds: string[]
}

export type RoundRequest = { gameId: string; round: number }
export type DiscardRequest = RoundRequest & { cardIds: string[] }
export type DeclarationRequest = RoundRequest & { type: 'declare'; cardIds: string[]; good: GoodId }

export const decisions = ['pass', 'inspect', 'bribe'] as const
export type Decision = typeof decisions[number]
export type InspectionChoice = { state: 'available' | 'busy' }

export type InspectionResult = {
  kind: 'compensation' | 'fine'
  amount: number
  admitted: GoodId[]
  confiscated: GoodId[]
}

export type DebtView = {
  state: 'payment'
  merchantId: string
  inspectorId: string
  payerId: string
  amount: number
  silver: number
}

export type ReportGood = GoodId | 'contraband'
type ReportPayment = { silver: number; goods: ReportGood[] }
export type ActionReport = { accepted: ReportGood[] } & (
  | { action: 'pass' }
  | { action: 'bribe'; payment: ReportPayment }
  | { action: 'inspect'; confiscated: GoodId[]; payment: ReportPayment; forgiven: number }
)
export type NetChange = { silver: number; goods: { good: ReportGood; count: number }[] }
export type ReturnedReport = {
  state: 'returned'
  remaining: number
  merchants: { playerId: string; good: GoodId; count: number; discards: GoodId[]; report: ActionReport; net: NetChange }[]
  officials: { playerId: string; role: Assignment['role']; net: NetChange }[]
}

type CrateRequest = RoundRequest & { merchantId: string; inspectorId: string }
export type InspectionRequest = CrateRequest & { type: 'decide'; decision: Decision }
export type SettlementRequest = CrateRequest & { type: 'settle' }
export type PaymentRequest = CrateRequest & { type: 'pay'; goods: GoodId[] }
export type WarehouseRequest = CrateRequest & { type: 'warehouse'; action: 'share' | 'close'; version: number }
export type BribeRequest = CrateRequest & { type: 'bribe'; amount: string; goods: GoodId[]; noPayment: boolean }
export type ReturnRequest = CrateRequest & { type: 'return' }
export type AdvanceRequest = RoundRequest & { type: 'advance' }
export type NoticeRequest = { type: 'notice'; gameId: string }
export type PhaseRequest = WarehouseRequest | NoticeRequest | AdvanceRequest | DeclarationRequest | InspectionRequest | SettlementRequest | PaymentRequest | BribeRequest | ReturnRequest
