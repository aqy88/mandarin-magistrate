import type { TableSize } from './tableSize'

export type RoomRequest = { hostName: string; capacity: TableSize }
export type RoomView = RoomRequest & { code: string; occupied: number }
export type RoomResult = { room: RoomView } | { error: string }

export interface RoomEvents {
  createRoom: (request: RoomRequest, reply: (result: RoomResult) => void) => void
}
