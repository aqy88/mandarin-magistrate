import type { TableSize } from './tableSize'

export type RoomRequest = { hostName: string; capacity: TableSize }
export type JoinRequest = { code: string; name: string }
export type RoomView = RoomRequest & { code: string; occupied: number; players: string[] }
export type RoomResult = { room: RoomView } | { error: string }
type Reply = (result: RoomResult) => void

export interface RoomEvents {
  createRoom: (request: RoomRequest, reply: Reply) => void
  joinRoom: (request: JoinRequest, reply: Reply) => void
}

export interface LobbyEvents {
  rosterChanged: (room: RoomView) => void
  roomClosed: () => void
}
