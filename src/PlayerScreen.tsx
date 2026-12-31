import { useEffect, useRef, useState } from 'react'
import { goods, type GoodId } from './goods'
import type { DiscardRequest, PhaseRequest, PhoneView, RoundRequest } from './phone'
import type { RoomView } from './room'
import { useRedraw } from './useRedraw'
import { HandCard } from './HandCard'
import './phone.css'
import { Warehouses } from './Warehouses'
import { Declaration } from './Declaration'
import { image } from './cardArt'

type Props = {
  room: RoomView
  view: PhoneView
  error?: string
  blocked: boolean
  onPhase: (request: PhaseRequest) => void
  onDiscard: (choice: DiscardRequest) => void
  previewArrival?: boolean
  onLanded?: (request: RoundRequest) => void
  onExit?: () => void
}

export function PlayerScreen({ room, view, error, blocked, onDiscard, onPhase, onLanded, previewArrival, onExit }: Props) {
  const [detail, setDetail] = useState<GoodId | 'balances' | 'confirm'>()
  const [draft, setDraft] = useState<string[]>([])
  const official = view.merchantIds.length > 0
  const locked = view.ownDiscard !== undefined
  const selected = locked ? [] : draft
  const { grid, flight } = useRedraw(view, onLanded, previewArrival)
  const canChoose = !official && !locked && !blocked
  const ready = view.readyOfficials.includes(view.playerId)
  const partner = view.officials.find(o => !view.readyOfficials.includes(o.id))

  function toggle(id: string) {
    setDraft(current => current.includes(id)
      ? current.filter(other => other !== id)
      : current.length < 5 ? [...current, id] : current)
  }

  const dialog = useRef<HTMLDialogElement>(null)
  const pressedInDialog = useRef(false)
  const name = (id: string) => room.players.find(p => p.id === id)!.name
  const silver = (id: string) => view.balances.find(p => p.id === id)!.silver
  const offline = room.players.filter(p => !p.connected)
  const card = goods.find(g => g.id === detail)
  useEffect(() => {
    pressedInDialog.current = false
    if (detail) dialog.current?.showModal()
  }, [detail])

  return (
    <main className="phone">
      <div className="round-info">
        <header className="phase">
          <div>
            <div className="round">Round {view.round}</div>
            <h1 className={view.phase === 'Declaration' ? 'declaration-heading' : undefined}>{view.claims ? 'Inspection' : view.phase} Phase</h1>
          </div>
          <div className="purse">
            <strong>{silver(view.playerId)} silver</strong>
            <button className="ledger-trigger" aria-haspopup="dialog" onClick={() => setDetail('balances')}>
              Trade Ledger
            </button>
          </div>
        </header>
        {error && <p className="notice" role="alert">{error}</p>}
        {!error && offline.length > 0 && <p className="notice" role="status">
          Offline · {offline.map(p => p.name).join(', ')}
        </p>}
        <div className="officials">
          {view.officials.map(official => {
            const self = official.id === view.playerId
            const assigned = view.inspectorId === official.id
            return (
              <div key={official.id} className={'official' + (self || assigned ? ' featured' : '')}>
                <img src={image(official.role.toLowerCase())} alt="" />
                <span>{official.role}</span>
                <strong><bdi>{name(official.id)}</bdi></strong>
                {(self || assigned) && <b>{self ? 'You' : 'Your Inspector'}</b>}
              </div>
            )
          })}
        </div>
        {view.merchantIds.length > 0 &&
          <p className="assignment phase-message">You are to inspect {new Intl.ListFormat('en').format(view.merchantIds.map(name))}.</p>}
      </div>
      {view.phase === 'Declaration' ? (
        <Declaration room={room} view={view} onPhase={onPhase} blocked={blocked} enlarge={setDetail} />
      ) : <>
        <div className="hand-area">
          <div className="hand-title">
            <h2>Your Hand</h2>
            <div className="gestures">
              {!official && !locked && <span>Tap to Discard</span>}
              <span>Hold to Enlarge</span>
            </div>
          </div>
          <div ref={grid} className={official ? 'card-grid inactive' : 'card-grid'}>
            {view.hand.map((card, i) => {
              const discard = view.ownDiscard?.find(d => d.slot === i)
              const motion = discard && flight
              const good = discard && motion === 'out' ? discard.good : card.good
              const label = goods.find(g => g.id === good)!.name
              return (
                <div key={i} className="card-slot" data-flight={motion} inert={!!motion}>
                  {motion !== 'empty' && (
                    <HandCard key={motion === 'out' ? 'discard' : card.id} src={image(good)} label={label} position={i + 1}
                      redrawn={!!discard && !view.waiting && motion !== 'out'}
                      selected={selected.includes(card.id)} onTap={canChoose ? () => toggle(card.id) : undefined}
                      onEnlarge={() => setDetail(good)} />
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <div className="discard-actions">
          <p role="status">
            {ready && partner ? 'Waiting for ' + name(partner.id) + ' to proceed.' :
              !view.waiting && (view.redrawing || flight) ? 'Dealing replacement cards…' :
              view.waiting === 0 ? 'All merchants confirmed discards.' :
              official || locked ? 'Waiting for ' + view.waiting + (view.waiting === 1 ? ' merchant' : ' merchants') :
                selected.length + ' of 5 selected'}
          </p>
          {official ? (
            <button className="confirm-discard" disabled={blocked || view.waiting > 0 || view.redrawing || ready}
              onClick={() => onPhase({ type: 'processDeclarations', gameId: view.gameId, round: view.round })}>
              Process Declarations
            </button>
          ) : (
            <button className="confirm-discard" disabled={!canChoose} onClick={() => setDetail('confirm')}>
              {locked ? 'Confirmed' : selected.length ? 'Confirm Discard' : 'Keep All'}
            </button>
          )}
        </div>
      </>}
      <div className="phone-footer">
        <footer>Room <strong>{room.code}</strong></footer>
        {onExit && <button onClick={onExit}>Back to developer room</button>}
      </div>
      <dialog ref={dialog} className={card ? 'zoom' : detail === 'balances' ? 'ledger-dialog' : undefined}
        aria-label={detail === 'balances' ? 'Trade Ledger' : card?.name}
        aria-labelledby={detail === 'confirm' ? 'detail-title' : undefined} onClose={() => setDetail(undefined)}
        onContextMenu={event => { if (card) event.preventDefault() }}
        onPointerDownCapture={() => { pressedInDialog.current = true }}
        onClickCapture={event => {
          // Touch browsers can send the opening hold's click to the new Close button.
          if (card && event.detail && !pressedInDialog.current) event.stopPropagation()
        }}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        {detail === 'balances' ?
          <Warehouses room={room} view={view} close={() => dialog.current?.close()} /> :
        <div className={card ? undefined : 'detail-body'}>
          {card && <img draggable={false} src={image(card.id)} alt={card.name + ', ' + card.category +
            ', value ' + card.value + ', penalty ' + card.penalty + ' silver'} />}
          {detail === 'confirm' ? <>
            <h2 id="detail-title">{selected.length
              ? 'Are you sure you want to discard these cards?'
              : 'Are you sure you want to keep all cards?'}</h2>
            {selected.length > 0 && <div className="review-cards">
              {view.hand.filter(c => selected.includes(c.id)).map(c =>
                <img key={c.id} alt={goods.find(g => g.id === c.good)!.name} src={image(c.good)} />)}
            </div>}
            <div className="review-actions">
              <button onClick={() => dialog.current?.close()}>No</button>
              <button disabled={!canChoose} onClick={() => {
                dialog.current?.close()
                onDiscard({ gameId: view.gameId, round: view.round, cardIds: selected })
              }}>Yes</button>
            </div>
          </> : <button onClick={() => dialog.current?.close()}>Close</button>}
        </div>}
      </dialog>
    </main>
  )
}
