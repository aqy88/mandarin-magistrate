import type { WarehouseRequest, NoticeRequest, BribeRequest, DeclarationRequest, DiscardRequest, InspectionRequest, PaymentRequest, PhoneView, ReturnRequest, RoundRequest, SettlementRequest } from './phone'
import type { TableSize } from './tableSize'

export type RoomRequest = { hostName: string; capacity: TableSize }
export type JoinRequest = { code: string; name: string; token?: string; inviteId?: string }
export type Player = { id: string; name: string; connected: boolean }
export type SeatChange =
  | { type: 'resize'; capacity: TableSize }
  | { type: 'remove'; playerId: string }
export type RoomView = RoomRequest & {
  code: string
  inviteId?: string
  occupied: number
  players: Player[]
  readonly gameId?: string
  rematch?: 'open' | 'declined'
}
export type RoomResult = { room: RoomView } | { error: string }

// Only the owner receives this receipt. Never put it in a roster broadcast.
export type SeatReceipt = { token: string; playerId: string; isHost: boolean }
export type SeatResult = { room: RoomView; seat: SeatReceipt } | { error: string }
type SeatReply = (result: SeatResult) => void

export type TableAction = 'end' | 'again' | 'menu'
export type TableReply = SeatResult | { left: true } | { waiting: true }

export interface RoomEvents {
  tableAction: (gameId: string, action: TableAction, reply: (response: TableReply) => void) => void
  acknowledgeNotice: (request: NoticeRequest, reply: (result: { error?: string }) => void) => void
  advanceRound: (request: RoundRequest, reply: (result: { error?: string }) => void) => void
  redrawLanded: (request: RoundRequest) => void
  inspectWarehouse: (request: WarehouseRequest, reply: (result: { error?: string }) => void) => void
  settleBribe: (request: BribeRequest, reply: (result: { error?: string }) => void) => void
  confirmPayment: (request: PaymentRequest, reply: (result: { error?: string }) => void) => void
  settleInspection: (request: SettlementRequest, reply: (result: { error?: string }) => void) => void
  confirmReturn: (request: ReturnRequest, reply: (result: { error?: string }) => void) => void
  decideInspection: (request: InspectionRequest, reply: (result: { error?: string }) => void) => void
  advanceDeclarations: (request: DeclarationRequest, reply: (result: { error?: string }) => void) => void
  confirmDiscard: (request: DiscardRequest, reply: (result: { error?: string }) => void) => void
  leaveLobby: (code: string, reply: (result: { error?: string }) => void) => void
  cancelLobby: (code: string, reply: (result: { error?: string }) => void) => void
  startGame: (reply: (result: RoomResult) => void) => void
  manageSeats: (change: SeatChange, reply: (result: RoomResult) => void) => void
  createRoom: (request: RoomRequest, reply: SeatReply) => void
  joinRoom: (request: JoinRequest, reply: SeatReply) => void
  resumeSeat: (token: string, reply: SeatReply) => void
}

export interface LobbyEvents {
  phoneView: (view: PhoneView) => void
  rosterChanged: (room: RoomView) => void
  lobbyCancelled: () => void
  ended: () => void
  removed: () => void
  replaced: () => void
}

export const nameLimit = 15
const characters = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
export function limitName(name: string) {
  let count = 0
  for (const { index } of characters.segment(name)) {
    if (++count > nameLimit) return name.slice(0, index)
  }
  return name
}

export function nameKey(name: string) {
  return name.trim().normalize().toLowerCase()
}

export function startBlocker(room: RoomView) {
  if (room.occupied !== room.capacity) return 'Waiting for all seats to fill.'
  if (room.players.some(player => !player.connected)) return 'Waiting for players to reconnect.'
}
