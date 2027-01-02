import { useLayoutEffect, useRef, useState } from 'react'
import { RoomInvite } from './RoomInvite'
import { startBlocker, type RoomView, type SeatChange } from './room'
import { isTableSize, tableSizes } from './tableSize'

type Props = {
  room: RoomView
  isHost: boolean
  pending: boolean
  error: string
  onChange?: (change: SeatChange) => void
  onLeave?: () => void
  onCancel?: () => void
  onStart: () => void
}

// The first hand can replace the lobby between taps of a double-tap.
// Ignore only a repeat near Start Game, leaving other controls responsive.
function guardStartTap(x: number, y: number) {
  const guard = (event: MouseEvent) => {
    if (event.detail && Math.hypot(event.clientX - x, event.clientY - y) < 20) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  window.addEventListener('click', guard, true)
  window.setTimeout(() => window.removeEventListener('click', guard, true), 400)
}

type LobbyAction = { type: 'cancel' } | { type: 'remove'; playerId: string }

function LobbyConfirmation({ playerName, pending, confirm, back }: {
  playerName?: string
  pending: boolean
  confirm: () => void
  back: () => void
}) {
  const panel = useRef<HTMLDialogElement>(null)
  const safeButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    panel.current?.showModal()
    safeButton.current?.focus()
  }, [])

  return <dialog ref={panel} className="lobby-confirm" aria-labelledby="lobby-question"
    onCancel={event => { event.preventDefault(); back() }}>
    <div className="ledger">
      <p id="lobby-question">{playerName
        ? <>Remove <bdi>{playerName}</bdi> from this lobby?</>
        : 'Cancel this lobby? Everyone will return to the main menu and the room code will stop working.'}</p>
      <button disabled={pending} onClick={confirm}>{playerName ? 'Remove Player' : 'Cancel Lobby'}</button>
      <button ref={safeButton} onClick={back}>Back</button>
    </div>
  </dialog>
}

export function Roster({ room, isHost, pending, error, onChange, onStart, onCancel, onLeave }: Props) {
  const [action, setAction] = useState<LobbyAction>()
  const target = action?.type === 'remove' ? room.players.find(p => p.id === action.playerId) : undefined
  const canManage = isHost && !room.gameId
  const blocker = startBlocker(room)
  return (
    <div className="room">
      <div className="room-heading">
        <h2>Room code</h2>
        <strong>{room.code}</strong>
      </div>
      {canManage && room.inviteId && room.occupied < room.capacity &&
        <RoomInvite key={room.inviteId} code={room.code} inviteId={room.inviteId} />}
      <div className="seat-summary">
        <p role="status">{room.occupied}/{room.capacity} seats filled</p>
        {canManage && onChange && (
          <label>Size
            <select aria-label="Table size" value={room.capacity} disabled={pending}
              onChange={event => {
                const capacity = Number(event.target.value)
                if (isTableSize(capacity)) onChange({ type: 'resize', capacity })
              }}>
              {tableSizes.map(size => (
                <option key={size} disabled={size < room.occupied}>{size}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <ol role="list" aria-label="Players">
        {room.players.map((player, index) => (
          <li key={player.id}>
            <div className="seat-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}.</div>
            <div className="player">
              <div className="identity">
                <i className={player.connected ? 'online' : 'offline'} aria-hidden="true" />
                <bdi>{player.name}</bdi>
                <small className={player.connected ? 'visually-hidden' : 'offline-label'}>
                  {player.connected ? 'Online' : 'Offline'}
                </small>
              </div>
              {player.name === room.hostName ? <span>Host</span> : canManage && onChange && (
                <button className="remove" disabled={pending}
                  aria-label={`Remove ${player.name}`}
                  aria-haspopup="dialog" onClick={() => setAction({ type: 'remove', playerId: player.id })}>
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {canManage && (
        <button className="start" disabled={pending || !!blocker} title={blocker}
          onClick={event => {
            if (event.detail) guardStartTap(event.clientX, event.clientY)
            onStart()
          }}>
          Start Game
        </button>
      )}
      {canManage && onCancel && (
        <button className="cancel-lobby" disabled={pending} aria-haspopup="dialog"
          onClick={() => setAction({ type: 'cancel' })}>
          Cancel Lobby
        </button>
      )}
      {!isHost && !room.gameId && onLeave && (
        <button className="leave-lobby" disabled={pending} onClick={onLeave}>Leave Lobby</button>
      )}
      {canManage && action && (action.type === 'cancel' || target) && (
        <LobbyConfirmation playerName={target?.name} pending={pending} back={() => setAction(undefined)}
          confirm={() => {
            setAction(undefined)
            if (action.type === 'cancel') onCancel?.()
            else onChange?.(action)
          }} />
      )}
      {room.gameId && <p className="started" role="status">Game started</p>}
    </div>
  )
}
