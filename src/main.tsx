import { useRoundDeal } from './useRedraw'
import { PlayerScreen } from './PlayerScreen'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { isTableSize, tableSizes, type TableSize } from './tableSize'
import '@fontsource/cormorant-garamond/latin-700.css'
import { useLobby } from './useLobby'
import { playtestSeeds } from './playtest'
import { limitName } from './room'
import { clearInvite, readInvite } from './RoomInvite'
import { Roster } from './Roster'
import './style.css'

function LobbyScreen() {
  const [players, setPlayers] = useState<TableSize>(3)

  const [name, setName] = useState('')
  const [invite, setInvite] = useState(readInvite)
  const [joining, setJoining] = useState(invite !== undefined)
  const [code, setCode] = useState(invite?.code ?? '')
  function dismissInvite() {
    clearInvite()
    setInvite(undefined)
  }
  const { room, phone, waitingForHost, tableAction, isHost, ready, pending, error, setError, enterRoom, manageSeats, startGame, cancelLobby, leaveLobby, discard, redrawLanded, playPhase } = useLobby()
  useEffect(() => {
    if (room) {
      dismissInvite()
      setJoining(false)
      setCode('')
    }
  }, [room])
  const dealFrom = useRoundDeal(room, phone)
  const disabled = pending || !ready
  if (room && phone && room.gameId === phone.gameId) {
    return <PlayerScreen key={phone.gameId + '/' + phone.round} room={room} view={phone} dealFrom={dealFrom} error={error}
      host={isHost} waitingForHost={waitingForHost} onTable={tableAction} blocked={disabled} onDiscard={discard} onLanded={redrawLanded} onPhase={playPhase} />
  }

  return (
    <main>
      {import.meta.env.DEV && import.meta.env.MODE === 'playtest' &&
        <div className="playtest-label">Playtest{room ? ' · Seed ' + playtestSeeds(room.capacity).scheduleSeed : ''}</div>}
      <h1 className="game-title">Mandarin <span>Magistrate</span></h1>
      <section>
        <div className="ornament" aria-hidden="true">◆</div>
        {room ? (
          <Roster room={room} isHost={isHost} pending={disabled} error={error}
            onChange={manageSeats} onStart={startGame} onCancel={cancelLobby} onLeave={leaveLobby} />
        ) : (
          <form onSubmit={event => {
            event.preventDefault()
            if (name.trim()) enterRoom(name, players, joining ? code : undefined, invite?.inviteId)
          }}>
            {joining ? (
              <>
                <h2>Join a room</h2>
                {invite === null && <p role="alert">Invalid invite. Enter the four-letter room code.</p>}
                <label htmlFor="code">Room Code</label>
                <input id="code" placeholder="Four-letter word" maxLength={4} autoCorrect="off" spellCheck={false} autoComplete="off"
                  required value={code} disabled={disabled} autoCapitalize="characters"
                  onChange={event => {
                    dismissInvite()
                    setError('')
                    setCode(event.target.value.trim().toUpperCase())
                  }} />
              </>
            ) : (
              <fieldset disabled={disabled}>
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
            <label htmlFor="name">{joining ? 'Your Name' : 'Host Name'}</label>
            <input id="name" autoComplete="nickname" placeholder="Enter your name"
              required value={name} disabled={disabled}
              onChange={event => setName(limitName(event.target.value))} />
            {error && <p role="alert">{error}</p>}
            <button disabled={disabled || !name.trim() || (joining && !code)}>
              {joining ? (pending ? 'Joining…' : 'Join room') : (pending ? 'Creating…' : 'Create room')}
            </button>
            <button type="button" className="switch" disabled={disabled}
              onClick={() => { dismissInvite(); setJoining(!joining); setError('') }}>
              {joining ? 'Create a room instead' : 'Join with a room code'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV && location.pathname === '/dev-room') {
  void import('./DeveloperRoom').then(({ DeveloperRoom }) => root.render(<DeveloperRoom />))
} else {
  root.render(<LobbyScreen />)
}
