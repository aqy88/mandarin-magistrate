import { useLayoutEffect, useState } from 'react'
import { preload } from 'react-dom'
import { CrateReveal } from './CrateReveal'
import { image, countGoods } from './cardArt'
import { copiesFor, goods, type GoodId } from './goods'
import { Stack, Stock } from './StockCards'
import { HandCard } from './HandCard'
import type { InspectionTransfer, PhoneView, PhaseRequest } from './phone'
import type { RoomView } from './room'
import { InspectionActions } from './InspectionActions'
import './declaration.css'

type Props = {
  room: RoomView
  view: PhoneView
  blocked: boolean
  error?: string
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

function TransferLine({ transfer }: { transfer: InspectionTransfer }) {
  const counts = countGoods(transfer.goods)
  const sign = transfer.direction === 'received' ? '+' : '−'
  const items = transfer.silver ? [sign + transfer.silver + ' silver'] : []
  for (const { id, name } of goods) {
    const count = counts.get(id)
    if (count) items.push(sign + count + ' ' + name)
  }
  const report = 'Result: ' + items.join(', ')
  return <div className="inspection-result" role="status" aria-label={report}>
    <span aria-hidden="true">{Array.from(report, (letter, i) =>
      <span key={i} style={{ animationDelay: 300 + i * 29 + 'ms' }}>{letter}</span>)}</span>
  </div>
}

const goodName = (id: GoodId) => goods.find(g => g.id === id)!.name

export function Declaration({ room, view, blocked, error, onPhase, enlarge }: Props) {
  // Only a local confirmation can start the animation. Restoring an inspected
  // seat (including a developer preview) goes straight to its verdict.
  const [revealRequested, setRevealRequested] = useState(false)
  const [packed, setPacked] = useState<string[]>([])
  const [label, setLabel] = useState<GoodId>()
  const { ownDeclaration, claims, discardReport, inspection, inspectorId } = view
  const official = view.merchantIds.length > 0
  const discarded = view.ownDiscard?.map(d => d.good) ?? []
  const name = (id: string) => room.players.find(p => p.id === id)!.name

  const inspecting = view.phase === 'Inspection'
  const confirmed = !!ownDeclaration
  useLayoutEffect(() => {
    // On a short phone the packing controls can be a full screen below the claim.
    if (confirmed) window.scrollTo(0, 0)
  }, [confirmed])

  if (inspection?.state === 'revealed' && ownDeclaration && inspectorId) {
    return <CrateReveal cards={inspection.cards} result={inspection.result} declared={goodName(ownDeclaration.good)}
      name={name(view.playerId)} animate={revealRequested} enlarge={enlarge}
      blocked={blocked} error={error} onNext={() => onPhase({
        type: 'settle', gameId: view.gameId, round: view.round,
        merchantId: view.playerId, inspectorId,
      })} />
  }

  const choice = inspection?.state === 'available' || inspection?.state === 'busy'
    ? inspection : undefined
  const waitingForDecision = !inspection || !!choice
  if (!official && waitingForDecision && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    preload(image('back'), { as: 'image' })
  }
  if (!ownDeclaration && !official) {
    return (
      <div className="packing">
        <div className="hand-title">
          <h2>Your Hand</h2>
          <div className="gestures"><span>Tap to Pack</span><span>Hold to Enlarge</span></div>
        </div>
        <div className="card-grid">
          {view.hand.map(({ id, good }, i) => (
            <HandCard key={id} src={image(good)} label={goodName(good)} position={i + 1}
              redrawn={view.ownDiscard?.some(d => d.slot === i)}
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
        <button className="confirm-discard" disabled={blocked || !label || !packed.length}
          aria-description={label && packed.length ? packed.length + ' ' + goodName(label) : undefined}
          onClick={() => label && onPhase({
            type: 'declare', gameId: view.gameId, round: view.round, cardIds: packed, good: label,
          })}>Confirm Declaration</button>
        <div className="packed-discards">
          <h3>Your Discards</h3>
          <p>{describeBatch(discarded)}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="declarations">
      {ownDeclaration && waitingForDecision && <p className="crate-notice">
        Place your crate (phone) down <span>for potential inspection!</span>
      </p>}
      {ownDeclaration && <div className="manifest personal">
        <h2><bdi>{name(view.playerId)}</bdi>’s Declaration</h2>
        <div className={choice ? 'inspection-choice' : undefined}>
          <div className="declared-good">
            <Stack good={ownDeclaration.good} label={goodName(ownDeclaration.good)}
              count={ownDeclaration.cardIds.length} />
          </div>
          {choice && inspectorId && <InspectionActions
            name={name(view.playerId)} inspector={name(inspectorId)} inspection={choice} blocked={blocked}
            onConfirm={decision => {
              setRevealRequested(decision === 'inspect')
              onPhase({ type: 'decide', gameId: view.gameId, round: view.round,
                merchantId: view.playerId, inspectorId, decision })
            }} />}
        </div>
        <h2 className="discard-heading">Discards</h2>
        {discarded.length
          ? <div className="discard-stacks"><Stock cards={discarded} /></div>
          : <p>Kept all</p>}
      </div>}
      {official && inspecting && !view.roundEnd && <p className="phase-message" role="status">All merchants have declared their goods.</p>}
      {official && claims?.map(claim => {
        const batch = discardReport?.find(b => b.playerId === claim.playerId)
        return (
          <div className="manifest" key={claim.playerId}>
            {view.merchantIds.includes(claim.playerId) && <small>Your inspection</small>}
            <div className="claim-line">
              <bdi>{name(claim.playerId)}</bdi>
              <strong>{claim.count} {goodName(claim.good)}</strong>
              {batch && <span className="inspection-mark" role="img" aria-label={claim.complete ? 'Complete' : 'Incomplete'}>
                {claim.complete && <img src={image('approved')} alt="" />}
              </span>}
            </div>
            {claim.transfer && <TransferLine transfer={claim.transfer} />}
            {batch && <p>Discards: {describeBatch(batch.goods)}</p>}
          </div>
        )
      })}
    </div>
  )
}
