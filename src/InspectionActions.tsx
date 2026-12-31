import { useEffect, useRef, useState } from 'react'

const actions = ['Pass', 'Take a Look-see', 'Bribe'] as const
type Action = typeof actions[number]

export function InspectionActions({ name, blocked }: { name: string; blocked: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [action, setAction] = useState<Action>()
  const [preview, setPreview] = useState<Action>()
  const merchant = <bdi>{name}</bdi>
  const question = {
    Pass: <>Allow {merchant}'s goods through customs?</>,
    'Take a Look-see': <>Open {merchant}'s crate for inspection?</>,
    Bribe: <>Accept {merchant}'s bribe and allow their goods through customs?</>,
  }

  useEffect(() => {
    if (action) dialog.current?.showModal()
  }, [action])

  return <>
    <div className="inspection-actions">
      {actions.map(choice => <button key={choice} disabled={blocked} aria-haspopup="dialog"
        onClick={() => { setPreview(undefined); setAction(choice) }}>{choice}</button>)}
    </div>
    <dialog ref={dialog} aria-labelledby="inspection-question" onClose={() => setAction(undefined)}>
      <div className="detail-body">
        <h2 id="inspection-question">{action && question[action]}</h2>
        <div className="review-actions">
          <button onClick={() => dialog.current?.close()}>No</button>
          <button disabled={blocked} onClick={() => {
            // M13 previews only. Completion must come from the server.
            setPreview(action)
            dialog.current?.close()
          }}>Yes</button>
        </div>
      </div>
    </dialog>
    {preview && <p className="decision-preview" role="status">{preview} preview only. The crate is unchanged.</p>}
  </>
}
