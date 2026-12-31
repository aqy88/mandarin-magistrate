import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { isTableSize, tableSizes, type TableSize } from './tableSize'
import '@fontsource/cormorant-garamond/latin-700.css'
import { io, type Socket } from 'socket.io-client'
import type { LobbyEvents, RoomEvents, RoomView, SeatChange } from './room'
import { Roster } from './Roster'
import './style.css'

const socket: Socket<LobbyEvents, RoomEvents> = io({ autoConnect: false })

function LobbyScreen() {
  const [players, setPlayers] = useState<TableSize>(3)

  const [name, setName] = useState('')
  const [joining, setJoining] = useState(false)
  const [code, setCode] = useState('')
  const [room, setRoom] = useState<RoomView>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function offline() {
      setRoom(undefined)
      setPending(false)
      setError('Connection lost. Try again once connected.')
    }
    function closed() {
      setRoom(undefined)
      setCode('')
      setError('The host closed this room.')
    }
    function removed() {
      setRoom(undefined)
      setCode('')
      setError('The host removed you from this room.')
    }
    socket.on('removed', removed)
    socket.on('rosterChanged', setRoom)
    socket.on('roomClosed', closed)
    socket.on('disconnect', offline)
    socket.connect()
    return () => {
      socket.off('rosterChanged', setRoom)
      socket.off('removed', removed)
      socket.off('roomClosed', closed)
      socket.off('disconnect', offline)
      socket.disconnect()
    }
  }, [])

  async function enterRoom(event: FormEvent) {
    event.preventDefault()
    if (pending || !name.trim()) return
    if (!socket.connected) {
      setError('Room server unavailable. Try again shortly.')
      return
    }
    setPending(true)
    setError('')
    try {
      const result = joining
        ? await socket.timeout(5000).emitWithAck('joinRoom', { name, code })
        : await socket.timeout(5000).emitWithAck('createRoom', { hostName: name, capacity: players })
      if ('room' in result) setRoom(result.room)
      else setError(result.error)
    } catch {
      setError('No response from the room server. Please try again.')
    } finally {
      setPending(false)
    }
  }

  async function manageSeats(change: SeatChange) {
    if (pending || !socket.connected) return
    setPending(true)
    setError('')
    try {
      const result = await socket.timeout(5000).emitWithAck('manageSeats', change)
      if ('room' in result) setRoom(result.room)
      else setError(result.error)
    } catch {
      setError('Could not confirm the seat change. Check the roster and try again.')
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
          <Roster room={room} isHost={room.hostName === name.trim()} pending={pending} error={error}
            onChange={manageSeats} />
        ) : (
          <form onSubmit={enterRoom}>
            {joining ? (
              <>
                <h2>Join a room</h2>
                <label htmlFor="code">Room code</label>
                <input id="code" placeholder="Six-character code" autoComplete="off"
                  required value={code} disabled={pending} autoCapitalize="characters"
                  onChange={event => setCode(event.target.value.trim().toUpperCase())} />
              </>
            ) : (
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
            )}
            <label htmlFor="name">{joining ? 'Your name' : 'Host name'}</label>
            <input id="name" autoComplete="nickname" placeholder="Enter your name"
              required value={name} disabled={pending}
              onChange={event => setName(event.target.value)} />
            {error && <p role="alert">{error}</p>}
            <button disabled={pending || !name.trim() || (joining && !code)}>
              {joining ? (pending ? 'Joining…' : 'Join room') : (pending ? 'Creating…' : 'Create room')}
            </button>
            <button type="button" className="switch" disabled={pending}
              onClick={() => { setJoining(!joining); setError('') }}>
              {joining ? 'Create a room instead' : 'Join with a room code'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<LobbyScreen />)
