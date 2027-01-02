import { useEffect, useState } from 'react'

export function readInvite() {
  const value = new URL(location.href).searchParams.get('join')
  if (value === null) return
  const match = /^([a-z]{4})-([a-f0-9]{12})$/i.exec(value)
  return match ? { code: match[1].toUpperCase(), inviteId: match[2].toLowerCase() } : null
}

export function clearInvite() {
  const url = new URL(location.href)
  if (!url.searchParams.has('join')) return
  url.searchParams.delete('join')
  history.replaceState(history.state, '', url)
}

export function RoomInvite({ code, inviteId }: { code: string; inviteId: string }) {
  const [feedback, setFeedback] = useState<'copied' | 'manual'>()
  const link = new URL('/', location.origin)
  link.searchParams.set('join', code + '-' + inviteId)
  const data = { title: 'Mandarin Magistrate', url: link.href }
  const share = typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))

  useEffect(() => {
    if (feedback !== 'copied') return
    const timer = window.setTimeout(() => setFeedback(undefined), 2500)
    return () => window.clearTimeout(timer)
  }, [feedback])

  async function invite() {
    setFeedback(undefined)
    if (share) {
      try {
        await navigator.share(data)
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(link.href)
      setFeedback('copied')
    } catch {
      setFeedback('manual')
    }
  }

  return <div className="room-invite">
    <button type="button" onClick={invite} aria-live="polite">
      {feedback === 'copied' ? 'Link Copied' : share ? 'Share Invite' : 'Copy Invite Link'}
    </button>
    {feedback === 'manual' && <label>Copy this link
      <input readOnly value={link.href} onFocus={e => e.currentTarget.select()} onClick={e => e.currentTarget.select()} />
    </label>}
  </div>
}
