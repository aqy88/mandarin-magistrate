import { Silver } from './Silver'
import { useEffect, useRef, useState } from 'react'
import { goods, type GoodId } from './goods'
import type { DiscardRequest, PhaseRequest, PhoneView, RoundRequest } from './phone'
import type { RoomView, TableAction } from './room'
import { useRedraw } from './useRedraw'
import { HandCard } from './HandCard'
import './phone.css'
import { HostMenu } from './HostMenu'
import { Gunboats } from './Gunboats'
import { FinalScores } from './FinalScores'
import './endgame.css'
import { GoodsValues } from './GoodsValues'
import { TradeHonors } from './TradeHonors'
import { ReportCopy } from './Reports'
import { ReturnCrate } from './CrateReturn'
import { Warehouses } from './Warehouses'
import { WarehouseInspection } from './WarehouseInspection'
import { BribeSettlement } from './BribeSettlement'
import { DebtSettlement } from './DebtSettlement'
import { Declaration } from './Declaration'
import { image } from './cardArt'

type Props = {
  room: RoomView
  host: boolean
  waitingForHost?: boolean
  onTable: (action: TableAction) => void
  view: PhoneView
  error?: string
  blocked: boolean
  onPhase: (request: PhaseRequest) => void
  onDiscard: (choice: DiscardRequest) => void
  dealFrom?: number
  previewArrival?: boolean
  onLanded?: (request: RoundRequest) => void
  onExit?: () => void
}

export function PlayerScreen({ room, host, waitingForHost, onTable, view, error, blocked, onDiscard, onPhase, onLanded, previewArrival, dealFrom, onExit }: Props) {
  const [detail, setDetail] = useState<GoodId | 'balances' | 'honors' | 'values' | 'confirm'>()
  const [draft, setDraft] = useState<string[]>([])
  const official = view.merchantIds.length > 0
  const { inspection, inspectorId, warehouseInspection } = view
  const debt = inspection?.state === 'payment' ? inspection : undefined
  const returned = inspection?.state === 'returned' && !!view.roundEnd
  const returning = inspection?.state === 'returning'
  const revealed = inspection?.state === 'revealed'
  const bribe = inspection?.state === 'bribe'
  const [reviewingBribe, setReviewingBribe] = useState(false)
  const ledgerLocked = !!view.ownDeclaration && !revealed && !(bribe && reviewingBribe)
  const locked = view.ownDiscard !== undefined
  const selected = locked ? [] : draft
  const { grid, flight, dealing } = useRedraw(view, onLanded, previewArrival, dealFrom)
  const canChoose = !official && !locked && !blocked && !dealing
  const phase = flight ? 'Discard' : view.phase
  const awaiting = official && phase === 'Declaration'
  const heading = view.roundEnd === 'finished' ? 'Game Over'
    : view.roundEnd ? 'Round Complete' : phase + ' Phase'
  const [showScores, setShowScores] = useState(false)

  const reporting = !showScores && (returned || (official && phase === 'Inspection' && !debt))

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
  const dialogClass = detail === 'honors' || detail === 'values' ? 'ledger-dialog honors-dialog'
    : detail === 'balances' ? 'ledger-dialog' : undefined
  const titleId = detail === 'confirm' ? 'detail-title' : detail === 'honors' ? 'honors-title'
    : detail === 'values' ? 'values-title' : undefined
  const card = goods.find(g => g.id === detail)
  useEffect(() => {
    pressedInDialog.current = false
    if (ledgerLocked && detail === 'balances') dialog.current?.close()
    else if (detail) dialog.current?.showModal()
  }, [detail, ledgerLocked])

  return (
    <main className={reporting ? 'phone reporting' : debt || bribe ? 'phone after-return' : 'phone'}>
      {warehouseInspection && <WarehouseInspection merchant={name(warehouseInspection.merchantId)}
        cards={warehouseInspection.cards} blocked={blocked} error={error}
        close={() => onPhase({ type: 'warehouse', action: 'close', gameId: view.gameId, round: view.round,
          merchantId: warehouseInspection.merchantId, inspectorId: view.playerId, version: warehouseInspection.version })} />}
      {view.gunboatNotice && <Gunboats blocked={blocked} error={error}
        dismiss={() => onPhase({ type: 'notice', gameId: view.gameId })} />}
      {showScores && view.scores ? <>
        {error && <p className="notice" role="alert">{error}</p>}
        <FinalScores waitingForHost={waitingForHost} declined={room.rematch === 'declined'}
          scores={view.scores} name={name} warehouses={view.warehouses} onTable={onTable} blocked={blocked} />
      </> : <>
      <div className="round-info">
        <header className="phase">
          <div>
            <div className="round-line">
              <span className="round">Round {view.round} / {view.totalRounds}</span>
            </div>
            <h1 className={phase !== 'Discard' ? 'declaration-heading' : undefined}>{heading}</h1>
          </div>
          <div className="purse">
            <strong><Silver amount={silver(view.playerId)} /></strong>
            <button className="ledger-trigger" disabled={ledgerLocked} aria-haspopup="dialog" onClick={() => setDetail('balances')}>
              Trade Ledger
            </button>
          </div>
        </header>
        {view.finalRound && !view.roundEnd && <p className="last-round">◆ Final Round ◆</p>}
        {error && <p className="notice" role="alert">{error}</p>}
        {!error && offline.length > 0 && <p className="notice" role="status">
          Offline · {offline.map(p => p.name).join(', ')}
        </p>}
        {!returned && !revealed && !debt && !bribe && <div className="officials">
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
        </div>}
        {official && view.roundEnd && <p className="phase-message">All inspections complete.</p>}
        {!view.roundEnd && !debt && official &&
          <p className="assignment phase-message">You are to inspect {new Intl.ListFormat('en').format(view.merchantIds.map(name))}.</p>}
      </div>
      {returning && inspectorId && <ReturnCrate name={name(view.playerId)}
        blocked={blocked} error={error} onExit={onExit}
        confirm={() => onPhase({
          type: 'return', gameId: view.gameId, round: view.round,
          merchantId: view.playerId, inspectorId,
        })} />}
      {bribe && inspectorId ? (
        <BribeSettlement merchant={name(view.playerId)} recipient={name(inspectorId)}
          balance={silver(view.playerId)} warehouse={view.warehouses.find(w => w.playerId === view.playerId)!}
          blocked={blocked} ready={reviewingBribe} onReady={() => setReviewingBribe(true)}
          sharing={!!inspection.disclosure?.open}
          onShare={() => onPhase({ type: 'warehouse', action: 'share', gameId: view.gameId, round: view.round,
            merchantId: view.playerId, inspectorId, version: inspection.disclosure?.version ?? 0 })}
          onSettle={(amount, goods, noPayment) => onPhase({
            type: 'bribe', gameId: view.gameId, round: view.round,
            merchantId: view.playerId, inspectorId, amount, goods, noPayment,
          })} />
      ) : debt ? (
        <DebtSettlement key={debt.merchantId} debt={debt} view={view} name={name} blocked={blocked} onPhase={onPhase} />
      ) : returned ? (
        <ReportCopy summary={inspection} name={name} />
      ) : phase !== 'Discard' && !awaiting ? (
        <Declaration room={room} view={view} error={error} onPhase={onPhase} blocked={blocked} enlarge={setDetail} />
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
              const motion = (dealing ? dealFrom !== undefined && i >= dealFrom : !!discard) ? flight : undefined
              const good = discard && motion === 'out' ? discard.good : card.good
              const label = goods.find(g => g.id === good)!.name
              return (
                <div key={i} className="card-slot" data-flight={motion} inert={!!motion}>
                  {motion !== 'empty' && (
                    <HandCard key={motion === 'out' ? 'discard' : card.id} src={image(good)} label={label} position={i + 1}
                      back={motion === 'in' || motion === 'flip' ? image('back') : undefined}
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
            {dealing ? 'Dealing cards…' :
              awaiting ? 'Awaiting merchant declarations...' :
              !view.waiting ? 'Dealing replacement cards…' :
              official || locked ? 'Waiting for ' + view.waiting + (view.waiting === 1 ? ' merchant' : ' merchants') :
                selected.length + ' of 5 selected'}
          </p>
          {!official && (
            <button className="confirm-discard" disabled={!canChoose} onClick={() => setDetail('confirm')}>
              {locked ? 'Confirmed' : selected.length ? 'Confirm Discard' : 'Keep All'}
            </button>
          )}
        </div>
      </>}
      {/* Keep the inspection area steady as the round action replaces the status. */}
      {!view.roundEnd && reporting && official &&
        <div className="round-action-space">
          <p className="phase-message" role="status">All merchants have declared their goods.</p>
        </div>}
      {view.roundEnd && <button className="next-round" disabled={blocked && !view.scores}
        onClick={() => view.scores ? setShowScores(true)
          : onPhase({ type: 'advance', gameId: view.gameId, round: view.round })}>
        {view.scores ? 'View Final Scores' : 'Advance to next round'}
      </button>}
      <nav className="reference-buttons" aria-label="Trade references">
        <button className="honors-trigger" aria-haspopup="dialog" onClick={() => setDetail('honors')}>Trade Honors</button>
        <button className="values-trigger" aria-haspopup="dialog" onClick={() => setDetail('values')}>Goods Values</button>
      </nav>
      </>}
      <footer className="phone-footer">
        {host && <HostMenu code={room.code} blocked={blocked} end={() => onTable('end')} />}
        {onExit && !returning && <button onClick={onExit}>Back to developer room</button>}
        <small className="room-reminder">Room <strong>{room.code}</strong></small>
      </footer>
      <dialog ref={dialog} className={card ? 'zoom' : dialogClass}
        aria-label={detail === 'balances' ? 'Trade Ledger' : card?.name}
        aria-labelledby={titleId} onClose={() => setDetail(undefined)}
        onContextMenu={event => { if (card) event.preventDefault() }}
        onPointerDownCapture={() => { pressedInDialog.current = true }}
        onClickCapture={event => {
          // Touch browsers can send the opening hold's click to the new Close button.
          if (card && event.detail && !pressedInDialog.current) event.stopPropagation()
        }}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
        {detail === 'values' ?
          <GoodsValues close={() => dialog.current?.close()} /> :
        detail === 'honors' ?
          <TradeHonors capacity={room.capacity} close={() => dialog.current?.close()} /> :
        detail === 'balances' ?
          !ledgerLocked && <Warehouses room={room} view={view} close={() => dialog.current?.close()} /> :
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
