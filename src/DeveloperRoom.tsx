import { useRoundDeal } from './useRedraw'
import { PlayerScreen } from './PlayerScreen'
import { DealInspector } from './DealInspector'
import { ScheduleInspector } from './ScheduleInspector'
import { DeckInspector } from './DeckInspector'
import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { inspectionSamples, type DeveloperAction, type DeveloperEvents, type DeveloperView, type InspectionSample } from './developer'
import { isTableSize, tableSizes } from './tableSize'
import { playtestSeeds } from './playtest'
import { Roster } from './Roster'
import './developer.css'

const socket: Socket<{}, DeveloperEvents> = io('/developer', { autoConnect: false })

export function DeveloperRoom() {
  const [view, setView] = useState<DeveloperView>()
  const [pending, setPending] = useState(false)
  const [viewedDeals, setViewedDeals] = useState<string[]>([])
  const [preview, setPreview] = useState(false)
  const [sample, setSample] = useState<InspectionSample>('dealt')
  const [crateSize, setCrateSize] = useState(6)
  const [error, setError] = useState('')

  function send(action: DeveloperAction) {
    if (!socket.connected) return
    if (action.type === 'reset') {
      setViewedDeals([])
      setCrateSize(6)
      setSample('dealt')
    }
    setPending(true)
    setError('')
    socket.timeout(5000).emit('control', action, (err, result) => {
      setPending(false)
      if (err) setError('No response. Reload to reset the room.')
      else if ('error' in result) setError(result.error)
      else setView(result)
    })
  }

  useEffect(() => {
    document.title = 'Developer room · Mandarin Magistrate'
    const reset = () => send({ type: 'reset', capacity: 3 })
    function offline() {
      setView(undefined)
      setPreview(false)
      setError('Disconnected. Reconnecting will reset the test table.')
    }
    socket.on('connect', reset).on('disconnect', offline).on('connect_error', offline).connect()
    return () => {
      socket.off('connect', reset).off('disconnect', offline).off('connect_error', offline).disconnect()
    }
  }, [])

  const dealFrom = useRoundDeal(view?.room, view?.phone)
  if (!view) return <p className="dev-loading" role="status">{error || 'Opening developer room…'}</p>
  const { room, seat, paused } = view
  const stocked = view.phone?.warehouses.some(w => w.faceUp.length > 0 || w.hiddenCount > 0)
  if (preview && view.phone) {
    // Show arrivals once when returning to a merchant who was offscreen during the deal.
    const deal = [view.phone.gameId, view.phone.round, seat].join('/')
    const wave = deal + (view.phone.waiting ? '/deal' : '/exchange')
    const unseen = !viewedDeals.includes(wave)
    return <PlayerScreen key={deal} room={room} view={view.phone} error={error} blocked={pending || paused}
      host={seat === 0} onTable={action => {
        if (action === 'again') {
          setPreview(false)
          send({ type: 'reset', capacity: room.capacity })
        } else window.location.assign('/')
      }}
      previewArrival={unseen} dealFrom={unseen ? dealFrom : undefined}
      onPhase={request => send({ type: 'phase', request })}
      onDiscard={request => send({ type: 'discard', request })} onExit={() => {
        if (unseen) setViewedDeals([...viewedDeals, wave])
        setPreview(false)
      }} />
  }
  return (
    <main className="developer">
      <header>
        <h2>Developer room</h2>
        <p role="status">{paused ? 'Paused' : 'Running'}</p>
      </header>
      <fieldset disabled={pending}>
        <label>Seats
          <select aria-label="Seats" value={room.capacity} onChange={event => {
            const capacity = Number(event.target.value)
            if (isTableSize(capacity)) send({ type: 'reset', capacity })
          }}>
            {tableSizes.map(size => <option key={size}>{size}</option>)}
          </select>
        </label>
        <label>View as
          <select aria-label="View as" value={seat} onChange={event => send({ type: 'view', seat: Number(event.target.value) })}>
            {room.players.map((player, i) =>
              <option key={player.id} value={i}>{player.name}{i === 0 && ' · Host'}</option>)}
          </select>
        </label>
        <button onClick={() => send({ type: 'pause', paused: !paused })}>{paused ? 'Resume' : 'Pause'}</button>
        <button className="reset" onClick={() => send({ type: 'reset', capacity: room.capacity })}>Reset</button>
      </fieldset>
      <p>Changing the seat count resets this test table.</p>
      {!view.phone && <button className="preview" disabled={pending || paused || seat !== 0}
        onClick={() => send({ type: 'fullGame' })}>
        Full game · Seed {playtestSeeds(room.capacity).scheduleSeed}
      </button>}
      {view.fullGame && <p>Full game · Seed {view.scheduleSeed} · Switch seats with View as.{' '}
        <a href={'/tests/games/#' + room.capacity + '/1'} target="_blank" rel="noopener">Round guide ↗</a>
      </p>}
      {!view.phone && <fieldset className="preview" disabled={pending || paused}>
        <label className="sample-selection">Inspection sample
          <select aria-label="Inspection sample" value={sample} onChange={event => setSample(event.target.value as InspectionSample)}>
            {Object.entries(inspectionSamples).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>Crate size
          <select aria-label="Crate size" disabled={sample !== 'dealt'} value={sample === 'dealt' ? crateSize : 3} onChange={event => setCrateSize(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6].map(size =>
              <option key={size} value={size}>{size} {size === 1 ? 'card' : 'cards'}</option>)}
          </select>
        </label>
        <button onClick={() => send({ type: 'sampleInspection', sample, crateSize })}>Load inspection sample</button>
        <button onClick={() => send({ type: 'sampleRound', final: false })}>Last crate · Round 1</button>
        <button onClick={() => send({ type: 'sampleRound', final: 'penultimate' })}>Last crate · Before final round</button>
        <button onClick={() => send({ type: 'sampleRound', final: true })}>Last crate · Final round</button>
        {room.capacity === 5 && <>
          <button onClick={() => send({ type: 'sampleGunboats', stage: 'deal' })}>Gunboats · Round 9</button>
          <button onClick={() => send({ type: 'sampleGunboats', stage: 'last' })}>Gunboats · Last crate</button>
        </>}
      </fieldset>}
      {view.phone && <button className="preview" disabled={pending} onClick={() => setPreview(true)}>Preview phone</button>}
      {view.phone && !view.fullGame && <button className="preview" disabled={pending || stocked || !!view.phone.roundEnd}
        onClick={() => send({ type: 'sampleWarehouses' })}>
        {stocked ? 'Sample warehouses loaded' : 'Load sample warehouses'}
      </button>}
      <DealInspector view={view} pending={pending} retry={() => send({ type: 'start' })} />
      <DeckInspector room={room} deck={view.deck} deal={view.deal} />
      <ScheduleInspector view={view} />
      <section>
        <Roster room={room} isHost={seat === 0} pending={pending || paused}
          error={error} onStart={() => send({ type: 'start' })} />
      </section>
    </main>
  )
}
