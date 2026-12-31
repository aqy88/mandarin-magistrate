import type { ScheduledRound } from './schedule'
import type { GoodId } from './goods'
import type { RoomView } from './room'
import type { TableSize } from './tableSize'

export type DeckSummary = { total: number; unique: number; counts: { good: GoodId; count: number }[] }
export type DeveloperView = { room: RoomView; seat: number; paused: boolean; deck: DeckSummary; schedule?: ScheduledRound[]; scheduleSeed: number }
export type DeveloperAction =
  | { type: 'reset'; capacity: TableSize }
  | { type: 'view'; seat: number }
  | { type: 'pause'; paused: boolean }
  | { type: 'start' }
export interface DeveloperEvents {
  control: (action: DeveloperAction, reply: (result: DeveloperView | { error: string }) => void) => void
}
