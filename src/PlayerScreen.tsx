import { useEffect, useRef, useState } from 'react'
import { goods, type GoodId } from './goods'
import type { DiscardRequest, PhoneView } from './phone'
import type { RoomView } from './room'
import { HandCard } from './HandCard'
import './phone.css'

const art = import.meta.glob('../assets/mobile/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const image = (key: string) => art['../assets/mobile/' + key + '.webp']

function describeBatch(batch: GoodId[]) {
  if (!batch.length) return 'Kept all'
  return goods.flatMap(({ id, name }) => {
    const count = batch.filter(good => good === id).length
    return count ? [count === 1 ? name : name + ' × ' + count] : []
  }).join(' · ')
}

type Props = {
  room: RoomView
  view: PhoneView
  error?: string
  blocked: boolean
  onDiscard: (choice: DiscardRequest) => void
  onExit?: () => void
}

export function PlayerScreen({ room, view, error, blocked, onDiscard, onExit }: Props) {
  const [detail, setDetail] = useState<GoodId | 'balances' | 'confirm' | 'discards'>()
  const [draft, setDraft] = useState<string[]>([])
  const official = view.merchantIds.length > 0
  const locked = view.confirmedIds !== undefined
  const selected = view.confirmedIds ?? draft
  const canChoose = !official && !locked && !blocked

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
            <h1>{view.phase} Phase</h1>
          </div>
          <button className="purse" onClick={() => setDetail('balances')}>
            <strong>{silver(view.playerId)} silver</strong>
            <span>All balances ›</span>
          </button>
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
          <p className="assignment">You are to inspect {new Intl.ListFormat('en').format(view.merchantIds.map(name))}.</p>}
      </div>
      <div className="hand-area">
        <div className="hand-title">
          <h2>Your Hand</h2>
          <div className="gestures">
            {!official && !locked && <span>Tap to Discard</span>}
            <span>Hold to Enlarge</span>
          </div>
        </div>
        <div className={official ? 'card-grid inactive' : 'card-grid'}>
          {view.hand.map(({ id, good }, i) => {
            const label = goods.find(g => g.id === good)!.name
            return (
              <HandCard key={id} src={image(good)} label={label} position={i + 1}
                selected={selected.includes(id)} onTap={canChoose ? () => toggle(id) : undefined} onEnlarge={() => setDetail(good)} />
            )
          })}
        </div>
      </div>
      <div className="discard-actions">
        <p role="status">
          {view.waiting === 0 ? 'All merchants confirmed discards.' :
            official || locked ? 'Waiting for ' + view.waiting + (view.waiting === 1 ? ' merchant' : ' merchants') :
              selected.length + ' of 5 selected'}
        </p>
        {official ? (
          <button className="confirm-discard" disabled={!view.discardReport} onClick={() => setDetail('discards')}>
            View Discards
          </button>
        ) : (
          <button className="confirm-discard" disabled={!canChoose} onClick={() => setDetail('confirm')}>
            {locked ? 'Confirmed' : selected.length ? 'Confirm Discard' : 'Keep All'}
          </button>
        )}
        <footer>Room <strong>{room.code}</strong></footer>
        {onExit && <button onClick={onExit}>Back to developer room</button>}
      </div>
      <dialog ref={dialog} className={card ? 'zoom' : undefined}
        aria-label={card?.name} aria-labelledby={card ? undefined : 'detail-title'} onClose={() => setDetail(undefined)}
        onContextMenu={event => { if (card) event.preventDefault() }}
        onPointerDownCapture={() => { pressedInDialog.current = true }}
        onClickCapture={event => {
          // Touch browsers can send the opening hold's click to the new Close button.
          if (card && event.detail && !pressedInDialog.current) event.stopPropagation()
        }}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        <div className={card ? undefined : 'detail-body'}>
          {card && <img draggable={false} src={image(card.id)} alt={card.name + ', ' + card.category +
            ', value ' + card.value + ', penalty ' + card.penalty + ' silver'} />}
          {detail === 'discards' && view.discardReport && <>
            <h2 id="detail-title">Merchant Discards</h2>
            <ul className="discard-report">
              {view.discardReport.map(batch => (
                <li key={batch.playerId}>
                  <strong><bdi>{name(batch.playerId)}</bdi></strong>
                  <span>{describeBatch(batch.goods)}</span>
                </li>
              ))}
            </ul>
          </>}
          {detail === 'balances' && <>
            <h2 id="detail-title">Silver balances</h2>
            <ul>
              {room.players.map(p => (
                <li key={p.id}>
                  <span><bdi>{p.name}</bdi>{p.id === view.playerId && ' (You)'}{!p.connected && ' · Offline'}</span>
                  <strong>{silver(p.id)} silver</strong>
                </li>
              ))}
            </ul>
          </>}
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
        </div>
      </dialog>
    </main>
  )
}
