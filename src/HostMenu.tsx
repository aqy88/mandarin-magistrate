import { useRef, useState, useLayoutEffect } from 'react'

export function HostMenu({ code, end, blocked }: { code: string; end: () => void; blocked: boolean }) {
  const panel = useRef<HTMLDialogElement>(null)
  const [panelName, setPanel] = useState<'menu' | 'confirm'>()
  useLayoutEffect(() => {
    if (panelName === 'menu' && !panel.current?.open) panel.current?.showModal()
  }, [panelName])
  return <>
    <button className="host-trigger" aria-haspopup="dialog" onClick={() => setPanel('menu')}>
      Host Menu
    </button>
    {panelName && <dialog className="ledger-dialog" ref={panel} aria-labelledby="host-title" onClose={() => setPanel(undefined)}>
      <div className="ledger host-options">
        {panelName === 'confirm' ? <>
          <h2 id="host-title">End this game?</h2>
          <p>Everyone will return to the main menu. This room cannot be reopened.</p>
          <button onClick={() => setPanel('menu')}>Keep Playing</button>
          <button disabled={blocked} onClick={() => { panel.current?.close(); end() }}>End Game for Everyone</button>
        </> : <>
          <h2 id="host-title">Room Code</h2>
          <strong>{code}</strong>
          <button onClick={() => panel.current?.close()}>Close</button>
          <button onClick={() => setPanel('confirm')}>End Game</button>
        </>}
      </div>
    </dialog>}
  </>
}
