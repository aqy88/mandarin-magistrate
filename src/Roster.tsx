import type { RoomView, SeatChange } from './room'
import { isTableSize, tableSizes } from './tableSize'

type Props = {
  room: RoomView
  isHost: boolean
  pending: boolean
  error: string
  onChange: (change: SeatChange) => void
}

export function Roster({ room, isHost, pending, error, onChange }: Props) {
  return (
    <div className="room">
      <h2>Room code</h2>
      <strong>{room.code}</strong>
      <div className="seat-summary">
        <p role="status">{room.occupied}/{room.capacity} seats filled</p>
        {isHost && (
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
              {player.name === room.hostName ? <span>Host</span> : isHost && (
                <button className="remove" disabled={pending}
                  aria-label={`Remove ${player.name}`}
                  onClick={() => {
                    if (window.confirm(`Remove ${player.name} from this room?`)) {
                      onChange({ type: 'remove', playerId: player.id })
                    }
                  }}>
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
