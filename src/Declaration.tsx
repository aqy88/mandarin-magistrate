import { useState } from 'react'
import { image, countGoods } from './cardArt'
import { copiesFor, goods, type GoodId } from './goods'
import { HandCard } from './HandCard'
import type { PhoneView, PhaseRequest } from './phone'
import type { RoomView } from './room'
import './declaration.css'

type Props = {
  room: RoomView
  view: PhoneView
  blocked: boolean
  onPhase: (choice: PhaseRequest) => void
  enlarge: (good: GoodId) => void
}

function describeBatch(batch: GoodId[]) {
  if (!batch.length) return 'Kept all'
  const counts = countGoods(batch)
  return goods.flatMap(({ id, name }) => {
    const count = counts.get(id)
    return count ? [count === 1 ? name : name + ' × ' + count] : []
  }).join(' · ')
}

const goodName = (id: GoodId) => goods.find(g => g.id === id)!.name

export function Declaration({ room, view, blocked, onPhase, enlarge }: Props) {
  const [packed, setPacked] = useState<string[]>([])
  const [label, setLabel] = useState<GoodId>()
  const { ownDeclaration, claims, discardReport, declarationsLeft } = view
  const kept = view.hand.filter(c => !view.confirmedIds?.includes(c.id))
  const discarded = view.hand.filter(c => view.confirmedIds?.includes(c.id)).map(c => c.good)
  const waiting = 'Waiting for ' + declarationsLeft + (declarationsLeft === 1 ? ' declaration' : ' declarations')
  const name = (id: string) => room.players.find(p => p.id === id)!.name

  if (!ownDeclaration && !view.merchantIds.length) {
    return (
      <div className="packing">
        <div className="hand-title">
          <h2>Your Hand</h2>
          <div className="gestures"><span>Tap to Pack</span><span>Hold to Enlarge</span></div>
        </div>
        <div className="card-grid">
          {kept.map(({ id, good }, i) => (
            <HandCard key={id} src={image(good)} label={goodName(good)} position={i + 1}
              selected={packed.includes(id)} onEnlarge={() => enlarge(good)}
              onTap={blocked ? undefined : () => setPacked(ids =>
                ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id])} />
          ))}
        </div>
        <fieldset disabled={blocked} className="crate-label">
          <legend>Declare as</legend>
          {goods.filter(g => g.category === 'legal' && copiesFor(g, room.capacity)).map(g =>
            <button key={g.id} aria-pressed={g.id === label} onClick={() => setLabel(g.id)}>{g.name}</button>)}
        </fieldset>
        <p role="status">{packed.length} {label ? goodName(label) : 'packed'}</p>
        <button className="confirm-discard" disabled={blocked || !label || !packed.length}
          onClick={() => label && onPhase({
            type: 'declare', gameId: view.gameId, round: view.round, cardIds: packed, good: label,
          })}>Confirm Declaration</button>
        <p className="packed-discards">Your discards · {describeBatch(discarded)}</p>
      </div>
    )
  }

  return (
    <div className="declarations">
      {ownDeclaration && <div className="manifest personal">
        <h2>Your Declaration</h2>
        <strong>{ownDeclaration.cardIds.length} {goodName(ownDeclaration.good)}</strong>
        <p>Discards · {describeBatch(discarded)}</p>
      </div>}
      <p role="status">{claims ? 'All merchants confirmed declarations.' : waiting}</p>
      {claims && claims.filter(c => c.playerId !== view.playerId).map(claim => {
        const batch = discardReport?.find(b => b.playerId === claim.playerId)
        return (
          <div className="manifest" key={claim.playerId}>
            {view.merchantIds.includes(claim.playerId) && <small>Your inspection</small>}
            <div><bdi>{name(claim.playerId)}</bdi><strong>{claim.count} {goodName(claim.good)}</strong></div>
            {batch && <p>Discards · {describeBatch(batch.goods)}</p>}
          </div>
        )
      })}
    </div>
  )
}
