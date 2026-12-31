import { useState, type ReactNode } from 'react'
import { Stack, Stock } from './StockCards'
import type { PhoneView, WarehouseView, WarehouseSummary } from './phone'
import type { RoomView } from './room'
import { image } from './cardArt'
import { warehouseValues } from './warehouseValues'
import './warehouses.css'

export function Warehouses({ room, view, close }: { room: RoomView; view: PhoneView; close: () => void }) {
  const [seat, setSeat] = useState<number>()
  const players = room.players
  const silver = (id: string) => view.balances.find(b => b.id === id)!.silver
  const player = seat === undefined ? undefined : players[seat]
  const stock = view.warehouses.find(w => w.playerId === player?.id)

  return (
    <div className="ledger">
      {seat === undefined || !player || !stock ? (
        <ul className="ledger-list" tabIndex={-1}>
          {players.map((p, i) => {
            const values = warehouseValues(view.warehouses.find(w => w.playerId === p.id)!)
            return (
              <li key={p.id}>
                <span><bdi>{p.name}</bdi>{p.id === view.playerId && ' (You)'}{!p.connected && ' · Offline'}</span>
                <strong>
                  <span>{silver(p.id)} silver <small>(coins)</small></span>
                  <span>{values.total} silver <small>(goods)</small></span>
                </strong>
                <button className="warehouse-link" aria-label={'Open warehouse for ' + p.name}
                  title={'Open warehouse for ' + p.name} onClick={() => setSeat(i)}>
                  <img src={image('crates')} alt="" draggable={false} />
                </button>
              </li>
            )
          })}
        </ul>
      ) : <>
        <div className="ledger-brand">Canton <i aria-hidden="true">◆</i> Customs</div>
        <div className="ledger-nav">
          <button aria-label="Previous warehouse" onClick={() => setSeat((seat + players.length - 1) % players.length)}>‹</button>
          <div aria-live="polite">
            <h2><bdi>{player.name}</bdi>{player.id === view.playerId && ' (You)'}</h2>
            <p>{silver(player.id)} silver</p>
          </div>
          <button aria-label="Next warehouse" onClick={() => setSeat((seat + 1) % players.length)}>›</button>
        </div>
        <WarehouseInventory key={player.id} stock={stock} />
      </>}
      <div className="ledger-actions">
        {player && <button onClick={() => setSeat(undefined)}>All players</button>}
        <button onClick={close}>Close</button>
      </div>
    </div>
  )
}

export function WarehouseInventory({ stock, highlights, children }: {
  children?: ReactNode
  stock: WarehouseView
  highlights?: WarehouseSummary['highlights']
}) {
  const { faceUp, faceDown } = warehouseValues(stock)
  return (
    <div className="ledger-page" role="region" aria-label="Warehouse inventory" tabIndex={0}>
      {children}
      {!stock.faceUp.length && !stock.hiddenCount && <p className="ledger-empty">No goods stored yet.</p>}
      {stock.faceUp.length > 0 && <>
        <h3>Face up <span>({faceUp} silver)</span></h3>
        <div className="stock-grid"><Stock cards={stock.faceUp} recent={highlights?.faceUp} /></div>
      </>}
      {stock.hiddenCount > 0 && <>
        <h3>Face down{faceDown !== undefined && <> <span>({faceDown} silver)</span></>}</h3>
        <div className="stock-grid">
          {stock.ownHidden ? <Stock cards={stock.ownHidden} recent={highlights?.faceDown} /> :
            <Stack good="back" label="Face-down cards" count={stock.hiddenCount} />}
        </div>
      </>}
    </div>
  )
}
