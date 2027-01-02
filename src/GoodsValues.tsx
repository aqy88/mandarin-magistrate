import { image } from './cardArt'
import { goods } from './goods'

export function GoodsValues({ close }: { close: () => void }) {
  return <div className="ledger values">
    <h2 id="values-title">Goods Values</h2>
    <div className="values-grid" role="region" aria-label="Card values and penalties in silver" tabIndex={0}>
      {goods.map(good => <figure key={good.id}>
        <img src={image(good.id)} alt={good.name} draggable={false}
          aria-description={'Value ' + good.value + ', penalty ' + good.penalty + ' silver'} />
      </figure>)}
    </div>
    <button onClick={close}>Close</button>
  </div>
}
