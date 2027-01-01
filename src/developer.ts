import type { DiscardRequest, PhaseRequest, PhoneView } from './phone'
import type { ScheduledRound } from './schedule'
import type { GoodId } from './goods'
import type { RoomView } from './room'
import type { TableSize } from './tableSize'

export type DeckSummary = { total: number; unique: number; counts: { good: GoodId; count: number }[] }
export type DeveloperView = { fullGame?: boolean; room: RoomView; seat: number; paused: boolean; deck: DeckSummary; schedule?: ScheduledRound[]; scheduleSeed: number; deal?: DealSummary; phone?: PhoneView }
export const inspectionSamples = {
  dealt: 'Dealt cards',
  honest: 'Three Tea',
  salt: 'Two Tea + Salt',
  none: 'No matches',
  cleared: 'Fine · Newly cleared Tea',
  mixed: 'Fine · Silk and Salt',
  short: 'Fine · Partial forgiveness',
  empty: 'Fine · Empty warehouse',
  official: 'Compensation · Magistrate pays',
  bribe: 'Bribe · 17 silver',
} as const
export type InspectionSample = keyof typeof inspectionSamples
export type DeveloperAction =
  | { type: 'phase'; request: PhaseRequest }
  | { type: 'discard'; request: DiscardRequest }
  | { type: 'sampleGunboats'; stage: 'deal' | 'last' }
  | { type: 'fullGame' }
  | { type: 'sampleRound'; final: boolean | 'penultimate' }
  | { type: 'sampleInspection'; crateSize?: number; sample?: InspectionSample }
  | { type: 'reset'; capacity: TableSize }
  | { type: 'view'; seat: number }
  | { type: 'pause'; paused: boolean }
  | { type: 'sampleWarehouses' }
  | { type: 'start' }
export interface DeveloperEvents {
  control: (action: DeveloperAction, reply: (result: DeveloperView | { error: string }) => void) => void
}

export type DealSummary = {
  seed: number
  retries: number
  round: number
  extras: number
  extraCounts: DeckSummary['counts']
  draw: number
  discard: number
  hands: { id: string; count: number; silver: number; turnsServed: number }[]
  selectedHand: GoodId[]
}
