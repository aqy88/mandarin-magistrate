import { HonorMedal } from './HonorMedal'
import { image } from './cardArt'
import { copiesFor, goods } from './goods'
import type { TableSize } from './tableSize'
import './honors.css'

export function TradeHonors({ capacity, close }: { capacity: TableSize; close: () => void }) {
  return (
    <div className="ledger honors">
      <div className="honors-page" tabIndex={-1}>
        <h2 id="honors-title">Canton Trade Honors</h2>
        <p>For each good, the two merchants who hold the most earn silver at game’s end.</p>
        <table aria-labelledby="honors-title">
          <thead>
            <tr>
              <th scope="col">Goods</th>
              <th scope="col">First<br />Merchant</th>
              <th scope="col">Second<br />Merchant</th>
            </tr>
          </thead>
          <tbody>
            {goods.map(g => g.bonuses && copiesFor(g, capacity) > 0 &&
              <tr key={g.id}>
                <th scope="row"><img src={image(g.id)} alt="" draggable={false} />{g.name}</th>
                {g.bonuses.map((silver, index) => (
                  <td key={index}>
                    <span className="honor-value">
                      <HonorMedal award={{ good: g.id, place: index === 0 ? 1 : 2, silver }} />
                      {silver}
                    </span>
                  </td>
                ))}
              </tr>)}
          </tbody>
        </table>
        <details onToggle={event => {
          if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
        }}>
          <summary>How Ties Work</summary>
          <p><strong>First place.</strong> Split both awards among those tied for first. No separate second prize is paid.</p>
          <p><strong>Second place.</strong> Split the second award among those tied for second.</p>
          <p>Round each share down. You need at least one card of that good to qualify.</p>
        </details>
      </div>
      <button onClick={close}>Close</button>
    </div>
  )
}
