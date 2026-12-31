import type { TableSize } from './tableSize'

export type RoomRequest = { hostName: string; capacity: TableSize }
export type JoinRequest = { code: string; name: string }
export type Player = { id: string; name: string }
export type SeatChange =
  | { type: 'resize'; capacity: TableSize }
  | { type: 'remove'; playerId: string }
export type RoomView = RoomRequest & { code: string; occupied: number; players: Player[] }
export type RoomResult = { room: RoomView } | { error: string }
type Reply = (result: RoomResult) => void

export interface RoomEvents {
  manageSeats: (change: SeatChange, reply: Reply) => void
  createRoom: (request: RoomRequest, reply: Reply) => void
  joinRoom: (request: JoinRequest, reply: Reply) => void
}

export interface LobbyEvents {
  rosterChanged: (room: RoomView) => void
  removed: () => void
  roomClosed: () => void
}
