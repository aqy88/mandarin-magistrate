import type { GoodId } from './goods'
import type { Assignment } from './schedule'

// This is the entire game payload a single phone may receive.
export type PhoneView = {
  gameId: string
  playerId: string
  round: number
  phase: 'Discard'
  confirmedIds?: string[]
  waiting: number
  discardReport?: { playerId: string; goods: GoodId[] }[]
  hand: { id: string; good: GoodId }[]
  balances: { id: string; silver: number }[]
  officials: { id: string; role: Assignment['role'] }[]
  inspectorId?: string
  merchantIds: string[]
}

export type DiscardRequest = { gameId: string; round: number; cardIds: string[] }
