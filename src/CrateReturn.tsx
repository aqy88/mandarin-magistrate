import { useLayoutEffect, useRef } from 'react'
import './return.css'

export function ReturnCrate({ name, blocked, error, confirm, onExit }: {
  name: string
  blocked: boolean
  error?: string
  confirm: () => void
  onExit?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])

  return (
    <dialog className="crate-return ledger-dialog" ref={dialog} aria-labelledby="return-title"
      onCancel={event => event.preventDefault()}>
      <h2 id="return-title">Please hand the crate (phone) back to <bdi>{name}</bdi>!</h2>
      {error && <p className="notice" role="alert">{error}</p>}
      <button disabled={blocked} onClick={confirm}>Confirm</button>
      {onExit && <button className="return-exit" onClick={onExit}>Back to developer room</button>}
    </dialog>
  )
}
