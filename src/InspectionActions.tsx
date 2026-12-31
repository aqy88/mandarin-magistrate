import { useEffect, useRef, useState } from 'react'
import { decisions, type Decision, type InspectionChoice } from './phone'

const labels = { pass: 'Pass', inspect: 'Take a Look-see', bribe: 'Bribe' }

type Props = {
  name: string
  inspector: string
  inspection: InspectionChoice
  blocked: boolean
  onConfirm: (choice: Decision) => void
}

export function InspectionActions({ name, inspector, inspection, blocked, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [action, setAction] = useState<Decision>()
  const merchant = <bdi>{name}</bdi>
  const question = {
    pass: <>Allow {merchant}'s goods through customs?</>,
    inspect: <>Open {merchant}'s crate for inspection?</>,
    bribe: <>Accept {merchant}'s bribe and allow their goods through customs?</>,
  }
  const busy = inspection.state === 'busy'

  useEffect(() => {
    // Another crate may have won the same official while this prompt was open.
    if (busy) dialog.current?.close()
    else if (action) dialog.current?.showModal()
  }, [action, busy])

  return <>
    <div className="inspection-actions">
      {decisions.map(choice => <button key={choice} disabled={blocked || busy} aria-haspopup="dialog"
        onClick={() => setAction(choice)}>{labels[choice]}</button>)}
    </div>
    <dialog ref={dialog} aria-labelledby="inspection-question"
      aria-describedby={action === 'bribe' ? 'bribe-terms' : undefined} onClose={() => setAction(undefined)}>
      <div className="detail-body">
        <h2 id="inspection-question">{action && question[action]}</h2>
        {action === 'bribe' && <p id="bribe-terms">
          Agree on the terms before confirming. Once you accept, the crate passes and cannot be inspected.
        </p>}
        <div className="review-actions">
          <button onClick={() => dialog.current?.close()}>No</button>
          <button disabled={!action || blocked || busy} onClick={() => {
            dialog.current?.close()
            if (action) onConfirm(action)
          }}>Yes</button>
        </div>
      </div>
    </dialog>
    {busy && <p className="inspection-busy" role="status"><bdi>{inspector}</bdi> is handling another crate.</p>}
  </>
}
