import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { isTableSize, tableSizes, type TableSize } from './tableSize'
import '@fontsource/cormorant-garamond/latin-700.css'
import { io, type Socket } from 'socket.io-client'
import type { RoomEvents, RoomView } from './room'
import './style.css'

const socket: Socket<{}, RoomEvents> = io({ autoConnect: false })

function HostScreen() {
  const [players, setPlayers] = useState<TableSize>(3)

  const [hostName, setHostName] = useState('')
  const [room, setRoom] = useState<RoomView>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function offline() {
      setRoom(undefined)
      setPending(false)
      setError('Connection lost. Please create a new room once connected.')
    }
    socket.on('disconnect', offline)
    socket.connect()
    return () => {
      socket.off('disconnect', offline)
      socket.disconnect()
    }
  }, [])

  async function createRoom(event: FormEvent) {
    event.preventDefault()
    if (pending || !hostName.trim()) return
    if (!socket.connected) {
      setError('Room server unavailable. Try again shortly.')
      return
    }
    setPending(true)
    setError('')
    try {
      const result = await socket.timeout(5000).emitWithAck('createRoom', {
        hostName: hostName.trim(), capacity: players,
      })
      if ('room' in result) setRoom(result.room)
      else setError(result.error)
    } catch {
      setError('No response from the room server. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main>
      <h1>Mandarin <span>Magistrate</span></h1>
      <section>
        <div className="ornament" aria-hidden="true">◆</div>
        {room ? (
          <div className="room" role="status">
            <h2>Room code</h2>
            <strong>{room.code}</strong>
            <p>{room.occupied}/{room.capacity} seats filled</p>
            <div className="host"><span>Host</span> <bdi>{room.hostName}</bdi></div>
          </div>
        ) : (
          <form onSubmit={createRoom}>
            <fieldset disabled={pending}>
              <legend>How many players?</legend>
              <div className="choices">
                {tableSizes.map(size => (
                  <label key={size}>
                    <input
                      type="radio"
                      name="players"
                      value={size}
                      checked={players === size}
                      onChange={event => {
                        const count = Number(event.currentTarget.value)
                        if (isTableSize(count)) setPlayers(count)
                      }}
                    />
                    <span>{size}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label htmlFor="host">Host name</label>
            <input id="host" autoComplete="nickname" placeholder="Enter your name"
              required value={hostName} disabled={pending}
              onChange={event => setHostName(event.target.value)} />
            {error && <p role="alert">{error}</p>}
            <button disabled={pending || !hostName.trim()}>
              {pending ? 'Creating…' : 'Create room'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<HostScreen />)
