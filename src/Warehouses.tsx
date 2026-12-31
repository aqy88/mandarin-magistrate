import { useState } from 'react'
import { countGoods, image } from './cardArt'
import { goods, type GoodId } from './goods'
import type { PhoneView } from './phone'
import type { RoomView } from './room'
import './warehouses.css'

function Stack({ good, label, count }: { good: GoodId | 'back'; label: string; count: number }) {
  return (
    <div className="stock-card">
      <img src={image(good)} alt={label} draggable={false} />
      <b>×{count}</b>
    </div>
  )
}

function Stock({ cards }: { cards: GoodId[] }) {
  const counts = countGoods(cards)
  return goods.map(({ id, name }) => {
    const count = counts.get(id)
    return count && <Stack key={id} good={id} label={name} count={count} />
  })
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
              <button onClick={() => setSeat(i)}>
                <span><bdi>{p.name}</bdi>{p.id === view.playerId && ' (You)'}{!p.connected && ' · Offline'}</span>
                <strong>{silver(p.id)} silver</strong>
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
          <div className="ledger-notes" aria-hidden="true">
            Entered at the Customs House<br />By lighter from Whampoa<br />Freight to be paid on delivery<br />
            Upon the morning tide<br />Examined and recorded<br />Received in good order
          </div>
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
