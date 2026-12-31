import { useEffect, useRef, useState } from 'react'
import { goods, type GoodId } from './goods'
import type { PhoneView } from './phone'
import type { RoomView } from './room'
import './phone.css'

const art = import.meta.glob('../assets/mobile/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const image = (key: string) => art['../assets/mobile/' + key + '.webp']

type Props = {
  room: RoomView
  view: PhoneView
  error?: string
  onExit?: () => void
}

export function PlayerScreen({ room, view, error, onExit }: Props) {
  const [detail, setDetail] = useState<GoodId | 'balances'>()
  const dialog = useRef<HTMLDialogElement>(null)
  const name = (id: string) => room.players.find(p => p.id === id)!.name
  const silver = (id: string) => view.balances.find(p => p.id === id)!.silver
  const offline = room.players.filter(p => !p.connected)
  const card = goods.find(g => g.id === detail)
  useEffect(() => {
    if (detail) dialog.current?.showModal()
  }, [detail])

  return (
    <main className="phone">
      <header className="phase">
        <div>
          <div className="round">Round {view.round}</div>
          <h1>{view.phase}</h1>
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
              {(self || assigned) && <b>{self ? 'You' : 'Your inspector'}</b>}
            </div>
          )
        })}
      </div>
      {view.merchantIds.length > 0 &&
        <p className="assignment">You inspect {new Intl.ListFormat('en').format(view.merchantIds.map(name))}</p>}
      <div className="hand-title">
        <h2><bdi>{name(view.playerId)}</bdi>’s hand</h2>
        <span>Tap to enlarge</span>
      </div>
      <div className="card-grid">
        {view.hand.map(({ id, good }, i) => {
          const label = goods.find(g => g.id === good)!.name
          return (
            <button key={id} className="goods-card" onClick={() => setDetail(good)}
              aria-label={'Enlarge ' + label + ', card ' + (i + 1)}>
              <img src={image(good)} alt="" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>
      <footer>Room <strong>{room.code}</strong></footer>
      {onExit && <button onClick={onExit}>Back to developer room</button>}
      <dialog ref={dialog} aria-labelledby="detail-title" onClose={() => setDetail(undefined)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        <div className="detail-body">
          {card && <>
            <h2 id="detail-title">{card.name}</h2>
            <img src={image(card.id)} alt="" />
            <p>{card.category === 'legal' ? 'Legal goods' : 'Contraband'}</p>
            <strong>Value {card.value} · Penalty {card.penalty} silver</strong>
          </>}
          {detail === 'balances' && <>
            <h2 id="detail-title">Silver balances</h2>
            <ul>
              {room.players.map(p => (
                <li key={p.id}>
                  <span><bdi>{p.name}</bdi>{p.id === view.playerId && ' (you)'}{!p.connected && ' · Offline'}</span>
                  <strong>{silver(p.id)} silver</strong>
                </li>
              ))}
            </ul>
          </>}
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </main>
  )
}
