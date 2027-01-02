import type { DiscardRequest, PhaseRequest, PhoneView, RoundRequest } from './phone'
import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { LobbyEvents, RoomEvents, RoomResult, RoomView, SeatChange, SeatResult, TableAction } from './room'
import type { TableSize } from './tableSize'
import { activeToken, forget, remember, savedToken } from './reservation'

const socket: Socket<LobbyEvents, RoomEvents> = io({ autoConnect: false })
const timeout = 5000

function redrawLanded(request: RoundRequest) {
  if (socket.connected) socket.emit('redrawLanded', request)
}

export function useLobby() {
  const [room, setRoom] = useState<RoomView>()
  const [phone, setPhone] = useState<PhoneView>()
  const [isHost, setHost] = useState(false)
  const [waitingForHost, setWaitingForHost] = useState(false)
  const [pending, setPending] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  function accept(result: SeatResult) {
    if ('error' in result) {
      forget()
      setRoom(undefined)
      setPhone(undefined)
      setError(result.error)
      return
    }
    const { room, seat } = result
    const player = room.players.find(p => p.id === seat.playerId)!
    remember(room.code, player.name, seat.token)
    setHost(seat.isHost)
    setRoom(room)
    setError('')
  }

  useEffect(() => {
    function offline() {
      setReady(false)
      setPending(false)
      setError('Connection lost. Reconnecting…')
    }
    function connected() {
      const token = activeToken()
      if (!token) {
        setReady(true)
        setError('')
        return
      }
      setError('Restoring your seat…')
      socket.timeout(timeout).emit('resumeSeat', token, (err, result) => {
        if (err) {
          // A timeout is not a rejection. Keep the token and retry on a new connection.
          if (socket.connected) socket.disconnect().connect()
          return
        }
        accept(result)
        setReady(true)
      })
    }
    function lobbyCancelled() {
      leaveTable('The host cancelled the lobby.')
    }
    function ended() {
      leaveTable('The host ended the game.')
    }
    function removed() {
      forget()
      setRoom(undefined)
      setPhone(undefined)
      setError('The host removed you from this room.')
    }
    function replaced() {
      forget(true)
      setRoom(undefined)
      setPhone(undefined)
      setError('Your seat is open in another tab.')
    }
    socket.on('connect', connected)
    socket.on('connect_error', offline)
    socket.on('lobbyCancelled', lobbyCancelled)
    socket.on('ended', ended)
    socket.on('removed', removed)
    socket.on('rosterChanged', setRoom)
    socket.on('phoneView', setPhone)
    socket.on('replaced', replaced)
    socket.on('disconnect', offline)
    socket.connect()
    return () => {
      socket.off('connect', connected)
      socket.off('connect_error', offline)
      socket.off('rosterChanged', setRoom)
      socket.off('phoneView', setPhone)
      socket.off('lobbyCancelled', lobbyCancelled)
      socket.off('ended', ended)
      socket.off('removed', removed)
      socket.off('replaced', replaced)
      socket.off('disconnect', offline)
      socket.disconnect()
    }
  }, [])

  async function submit(action: () => Promise<void>) {
    if (pending || !ready || !socket.connected) return
    setPending(true)
    setError('')
    try {
      await action()
    } catch {
      if (socket.connected) setError('No response from the room server. Please try again.')
    } finally {
      setPending(false)
    }
  }

  function enterRoom(name: string, capacity: TableSize, code?: string, inviteId?: string) {
    return submit(async () => {
      const result = code === undefined
        ? await socket.timeout(timeout).emitWithAck('createRoom', { hostName: name, capacity })
        : await socket.timeout(timeout).emitWithAck('joinRoom', { name, code, inviteId, token: savedToken(code, name) })
      accept(result)
    })
  }

  function updateRoom(result: RoomResult) {
    if ('room' in result) setRoom(result.room)
    else setError(result.error)
  }

  function manageSeats(change: SeatChange) {
    return submit(async () => updateRoom(await socket.timeout(timeout).emitWithAck('manageSeats', change)))
  }

  function discard(request: DiscardRequest) {
    return submit(async () => {
      const result = await socket.timeout(timeout).emitWithAck('confirmDiscard', request)
      if (result.error) setError(result.error)
    })
  }

  function playPhase(request: PhaseRequest) {
    return submit(async () => {
      const channel = socket.timeout(timeout)
      let result
      if (request.type === 'notice') result = await channel.emitWithAck('acknowledgeNotice', request)
      else if (request.type === 'advance') result = await channel.emitWithAck('advanceRound', request)
      else if (request.type === 'decide') result = await channel.emitWithAck('decideInspection', request)
      else if (request.type === 'warehouse') result = await channel.emitWithAck('inspectWarehouse', request)
      else if (request.type === 'bribe') result = await channel.emitWithAck('settleBribe', request)
      else if (request.type === 'pay') result = await channel.emitWithAck('confirmPayment', request)
      else if (request.type === 'settle') result = await channel.emitWithAck('settleInspection', request)
      else if (request.type === 'return') result = await channel.emitWithAck('confirmReturn', request)
      else result = await channel.emitWithAck('advanceDeclarations', request)
      if (result.error) setError(result.error)
    })
  }

  function leaveTable(message = '') {
    setWaitingForHost(false)
    forget()
    setHost(false)
    setPhone(undefined)
    setRoom(undefined)
    setError(message)
  }

  function tableAction(action: TableAction) {
    if (!phone) return
    return submit(async () => {
      const result = await socket.timeout(timeout).emitWithAck('tableAction', phone.gameId, action)
      if ('waiting' in result) {
        setWaitingForHost(true)
        return
      }
      if ('error' in result) setError(result.error)
      else if ('room' in result) {
        setPhone(undefined)
        forget()
        accept(result)
      } else if (action === 'menu') leaveTable()
    })
  }

  // The host's decision is part of the roster, so it also reaches a
  // waiting guest who reconnects after the host made their choice.
  useEffect(() => {
    if (!waitingForHost || !ready || pending || !room?.rematch || !phone) return
    setWaitingForHost(false)
    tableAction(room.rematch === 'open' ? 'again' : 'menu')
  }, [waitingForHost, room?.rematch, ready, pending, phone])

  function leaveLobby() {
    if (!room || room.gameId || isHost) return
    return submit(async () => {
      const result = await socket.timeout(timeout).emitWithAck('leaveLobby', room.code)
      if (result.error) setError(result.error)
      else leaveTable()
    })
  }

  function cancelLobby() {
    if (!room || room.gameId || !isHost) return
    return submit(async () => {
      const result = await socket.timeout(timeout).emitWithAck('cancelLobby', room.code)
      if (result.error) setError(result.error)
    })
  }

  function startGame() {
    return submit(async () => updateRoom(await socket.timeout(timeout).emitWithAck('startGame')))
  }

  return { room, phone, waitingForHost, tableAction, isHost, pending, ready, error, setError, enterRoom, manageSeats, startGame, cancelLobby, leaveLobby, discard, redrawLanded, playPhase }
}
