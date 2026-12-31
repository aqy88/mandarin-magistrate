import { useState } from 'react'
import { Stack, Stock } from './StockCards'
import type { PhoneView } from './phone'
import type { RoomView } from './room'
import './warehouses.css'

function CratesIcon() {
  return (
    <svg viewBox="0 0 36 32" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
      <rect x="11" y="2" width="14" height="12" rx="1" />
      <rect x="2" y="18" width="14" height="12" rx="1" />
      <rect x="20" y="18" width="14" height="12" rx="1" />
      <path d="M12 3l12 10m0-10L12 13M3 19l12 10m0-10L3 29m18-10 12 10m0-10L21 29" />
    </svg>
  )
}

export function Warehouses({ room, view, close }: { room: RoomView; view: PhoneView; close: () => void }) {
  const [seat, setSeat] = useState<number>()
  const players = room.players
  const silver = (id: string) => view.balances.find(b => b.id === id)!.silver
  const player = seat === undefined ? undefined : players[seat]
  const stock = view.warehouses.find(w => w.playerId === player?.id)
  const total = stock ? stock.faceUp.length + stock.hiddenCount : 0

  return (
    <div className="ledger">
      {seat === undefined || !player || !stock ? (
        <ul className="ledger-list">
          {players.map((p, i) => (
            <li key={p.id}>
              <span><bdi>{p.name}</bdi>{p.id === view.playerId && ' (You)'}{!p.connected && ' · Offline'}</span>
              <strong>{silver(p.id)} silver</strong>
              <button className="warehouse-link" aria-label={'Open warehouse for ' + p.name}
                title={'Open warehouse for ' + p.name} onClick={() => setSeat(i)}>
                <CratesIcon />
              </button>
            </li>
          ))}
        </ul>
      ) : <>
        <div className="ledger-brand">Canton <i aria-hidden="true">◆</i> Customs</div>
        <div className="ledger-nav">
          <button aria-label="Previous warehouse" onClick={() => setSeat((seat + players.length - 1) % players.length)}>‹</button>
          <div aria-live="polite">
            <h2><bdi>{player.name}</bdi>{player.id === view.playerId && ' (You)'}</h2>
            <p>{silver(player.id)} silver · {total} {total === 1 ? 'card' : 'cards'}</p>
          </div>
          <button aria-label="Next warehouse" onClick={() => setSeat((seat + 1) % players.length)}>›</button>
        </div>
        <div key={player.id} className="ledger-page" role="region" aria-label="Warehouse inventory" tabIndex={0}>
          {total === 0 && <p className="ledger-empty">No goods stored yet.</p>}
          {stock.faceUp.length > 0 && <>
            <h3>Face up · {stock.faceUp.length}</h3>
            <div className="stock-grid"><Stock cards={stock.faceUp} /></div>
          </>}
          {stock.hiddenCount > 0 && <>
            <h3>Face down · {stock.hiddenCount}</h3>
            <div className="stock-grid">
              {stock.ownHidden ? <Stock cards={stock.ownHidden} /> :
                <Stack good="back" label="Face-down cards" count={stock.hiddenCount} />}
            </div>
          </>}
        </div>
      </>}
      <div className="ledger-actions">
        {player && <button onClick={() => setSeat(undefined)}>All players</button>}
        <button onClick={close}>Close</button>
      </div>
    </div>
  )
}
