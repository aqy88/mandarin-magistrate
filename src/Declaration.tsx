import { useLayoutEffect, useState } from 'react'
import { preload } from 'react-dom'
import { CrateReveal } from './CrateReveal'
import { image } from './cardArt'
import { copiesFor, goods, type GoodId } from './goods'
import { Stack, Stock } from './StockCards'
import { HandCard } from './HandCard'
import { ActionDetails, Change, describeBatch } from './Reports'
import type { PhoneView, PhaseRequest } from './phone'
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

  const processed = inspection?.state === 'returned' ? inspection.merchants[0] : undefined
  const claim = processed ?? (ownDeclaration && { good: ownDeclaration.good, count: ownDeclaration.cardIds.length })
  const confirmed = !!claim
  useLayoutEffect(() => {
    // On a short phone the packing controls can be a full screen below the claim.
    if (confirmed) window.scrollTo(0, 0)
  }, [confirmed, !!processed])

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
  if (!claim && !official) {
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
    <div className="declarations" role={official ? 'region' : undefined}
      aria-label={official ? 'Inspection reports' : undefined} tabIndex={official ? 0 : undefined}>
      {ownDeclaration && waitingForDecision && <p className="crate-notice">
        Place your crate (phone) down <span>for potential inspection!</span>
      </p>}
      {processed && <p role="status" className="crate-notice waiting-notice">
        Waiting for the magistrate to process all merchants...
      </p>}
      {claim && <div className="manifest personal">
        <h2><bdi>{name(view.playerId)}</bdi>’s Declaration</h2>
        <div className={choice ? 'inspection-choice' : undefined}>
          <div className="declared-good">
            <Stack good={claim.good} label={goodName(claim.good)} count={claim.count} />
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
      {official && claims?.map(claim => {
        const batch = discardReport?.find(b => b.playerId === claim.playerId)
        return (
          <div className="manifest" key={claim.playerId}>
            {(!claim.complete || view.officials.length > 1) && view.merchantIds.includes(claim.playerId) && <small>Your inspection</small>}
            <div className="claim-line">
              <bdi>{name(claim.playerId)}</bdi>
              <strong>{claim.count} {goodName(claim.good)}</strong>
              {batch && <span className="inspection-mark" role="img" aria-label={claim.complete ? 'Complete' : 'Incomplete'}>
                {claim.complete && <img src={image('approved')} alt="" />}
              </span>}
            </div>
            {claim.report && <ActionDetails report={claim.report} official />}
            {claim.net && <Change net={claim.net} label="Merchant Net Change" />}
            {batch && <p>Discards: {describeBatch(batch.goods)}</p>}
          </div>
        )
      })}
      {official && view.officials.map(({ id, role, net }) => net && (
        <div className="manifest official-net" key={id}>
          <div className="claim-line"><bdi>{name(id)}</bdi><small>{role}</small></div>
          <Change net={net} />
        </div>
      ))}
    </div>
  )
}
