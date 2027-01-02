import { useLayoutEffect } from 'react'
import type { Score, WarehouseView } from './phone'
import type { TableAction } from './room'
import { goods } from './goods'
import { HonorMedal } from './HonorMedal'
import { Stock } from './StockCards'

type Props = {
  scores: Score[]
  warehouses: WarehouseView[]
  name: (id: string) => string
  onTable: (action: TableAction) => void
  blocked: boolean
  waitingForHost?: boolean
  declined: boolean
}

export function FinalScores({ scores, warehouses, name, onTable, blocked, waitingForHost, declined }: Props) {
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  let medalIndex = 0
  return <>
    <article className="ledger warehouse-summary standings">
      <div className="ledger-brand">Canton <i aria-hidden="true">◆</i> Customs</div>
      <h1>Final Scores</h1>
      <div className="score-rows">
        {scores.map(s => {
          const stock = warehouses.find(w => w.playerId === s.playerId)!
          const honors = [...s.honors].sort((a, b) => a.place - b.place)
          return <details key={s.playerId}>
            <summary>
              <span className="rank">{s.rank}</span>
              <span className="score-player">
                <bdi>{name(s.playerId)}</bdi>
                {!!honors.length && <span className="medals">
                  {honors.map(h => <HonorMedal key={h.good} award={h} index={medalIndex++} />)}
                </span>}
              </span>
              <strong>{s.total}</strong>
              <small>Coins {s.coins} · Goods {s.value} · Honors {s.total - s.coins - s.value}</small>
            </summary>
            {honors.length > 0 && <p className="awards">
              {honors.map(h => <span key={h.good}>{goods.find(g => g.id === h.good)!.name} · {h.place === 1 ? 'First' : 'Second'} Merchant +{h.silver}{h.tied && ' (Tie)'}</span>)}
            </p>}
            {stock.faceUp.length ? <div className="stock-grid"><Stock cards={stock.faceUp} /></div>
              : <p>Empty warehouse</p>}
          </details>
        })}
      </div>
    </article>
    <div className="ledger-actions score-actions">
      <button disabled={blocked || waitingForHost || declined} onClick={() => onTable('again')}>
        {declined ? 'Host left' : waitingForHost ? 'Waiting for host…' : 'Play again'}
      </button>
      <button disabled={blocked} onClick={() => onTable('menu')}>Main Menu</button>
    </div>
  </>
}
