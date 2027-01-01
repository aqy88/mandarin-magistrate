import { randomBytes } from 'node:crypto'
import type { Player, RoomView, SeatReceipt } from '../src/room'

// Private session data lives outside both the room view and the socket lifetime.
export type Seat = {
  room: RoomView
  player: Player
  receipt: SeatReceipt
  socketId?: string
}

export function createSeatRegistry() {
  const byToken = new Map<string, Seat>()
  const byPlayer = new Map<string, Seat>()

  function reserve(room: RoomView, player: Player, isHost: boolean): Seat {
    const token = randomBytes(32).toString('base64url')
    const seat = { room, player, receipt: { token, playerId: player.id, isHost } }
    byToken.set(token, seat)
    byPlayer.set(player.id, seat)
    return seat
  }

  function revokeGuest(room: RoomView, playerId: string) {
    const seat = byPlayer.get(playerId)
    if (!seat || seat.room !== room || seat.receipt.isHost) return
    return release(room, playerId)
  }

  function release(room: RoomView, id: string) {
    const seat = byPlayer.get(id)
    if (seat?.room !== room) return
    byToken.delete(seat.receipt.token)
    byPlayer.delete(id)
    return seat
  }

  return { reserve, release, has: (id: string) => byPlayer.has(id), revokeGuest, find: (token: string) => byToken.get(token) }
}
