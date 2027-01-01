import { useRef, useState, useLayoutEffect } from 'react'

export function HostMenu({ code, end, blocked }: { code: string; end: () => void; blocked: boolean }) {
  const panel = useRef<HTMLDialogElement>(null)
  const safeAction = useRef<HTMLButtonElement>(null)
  const [panelName, setPanel] = useState<'menu' | 'confirm'>()
  useLayoutEffect(() => {
    if (!panelName) return
    if (!panel.current?.open) panel.current?.showModal()
    safeAction.current?.focus({ preventScroll: true })
  }, [panelName])
  return <>
    <button className="host-trigger" aria-haspopup="dialog" onClick={() => setPanel('menu')}>
      Admin Menu
    </button>
    {panelName && <dialog className="ledger-dialog" ref={panel} aria-labelledby="host-title" onClose={() => setPanel(undefined)}>
      <div key={panelName} className="ledger host-options">
        {panelName === 'confirm' ? <>
          <p id="host-title"><strong>WARNING:</strong> This will end the current session and kick everyone back to the start lobby. Are you sure?</p>
          <button disabled={blocked} onClick={() => { panel.current?.close(); end() }}>End Game for Everyone</button>
          <button ref={safeAction} onClick={() => setPanel('menu')}>Cancel</button>
        </> : <>
          <h2 id="host-title">Room Code</h2>
          <strong>{code}</strong>
          <button onClick={() => setPanel('confirm')}>End Game</button>
          <button ref={safeAction} onClick={() => panel.current?.close()}>Close</button>
        </>}
      </div>
    </dialog>}
  </>
}
