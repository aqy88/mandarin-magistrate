import { useLayoutEffect, useRef, useState } from 'react'
import engraving from '../art/plates/pearl-river-1841.jpg'
import './gunboats.css'

export function Gunboats({ dismiss, blocked, error }: { dismiss: () => void; blocked: boolean; error?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    dialog.current?.showModal()
    const fallback = setTimeout(() => setReady(true), 2500)
    return () => clearTimeout(fallback)
  }, [])

  return <dialog className="gunboats" ref={dialog} aria-labelledby="gunboat-title"
    onCancel={e => e.preventDefault()} data-ready={ready}>
    <div className="dispatch">
      <h2 id="gunboat-title">We are firing upon the Qing forts! <span>All trade ends next round.</span></h2>
      <div className="river">
        <img alt="Ships on the Pearl River, 1841" draggable={false} src={engraving}
          onLoad={() => setReady(true)} onError={() => setReady(true)} />
      </div>
      <button disabled={blocked} onClick={dismiss}>Continue</button>
      {error && <p role="alert">{error}</p>}
    </div>
  </dialog>
}
