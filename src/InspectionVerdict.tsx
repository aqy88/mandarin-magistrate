import { useLayoutEffect, useRef } from 'react'
import type { InspectionResult } from './phone'
import type { GoodId } from './goods'
import { Stock } from './StockCards'
import './verdict.css'

function ResultGoods({ title, cards }: { title: string; cards: GoodId[] }) {
  return (
    <div className="verdict-group">
      <h3>{title}</h3>
      {cards.length
        ? <div className="verdict-stacks"><Stock cards={cards} /></div>
        : <p>None</p>}
    </div>
  )
}

export function InspectionVerdict({ result, onReview }: { result: InspectionResult; onReview: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const caught = result.kind === 'fine'
  const amount = <strong>{result.amount} silver</strong>
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog className="ledger-dialog verdict" ref={dialog} aria-labelledby="verdict-title"
      aria-describedby="verdict-demand" onCancel={onReview}>
      <div className="verdict-paper">
        <h2 id="verdict-title">{caught ? 'Caught!' : 'Honestly!'}</h2>
        <p id="verdict-demand">{caught
          ? <>The magistrate demands {amount} for your transgressions.</>
          : <>You demand {amount} from the impudent magistrate.</>}</p>
        <div className="verdict-goods" tabIndex={0} role="region" aria-label="Inspection details">
          <ResultGoods title="Admitted Goods" cards={result.admitted} />
          {caught && <ResultGoods title="Confiscated Goods" cards={result.confiscated} />}
        </div>
        <button onClick={onReview}>View Crate</button>
      </div>
    </dialog>
  )
}
