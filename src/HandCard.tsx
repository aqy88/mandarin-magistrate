import { useEffect, useRef } from 'react'

type Props = {
  src: string
  label: string
  position: number
  selected: boolean
  redrawn?: boolean
  back?: string
  onTap?: () => void
  onEnlarge: () => void
}

export function HandCard({ src, label, position, selected, redrawn, back, onTap, onEnlarge }: Props) {
  const press = useRef<{ x: number; y: number; timer: number } | null>(null)
  const skipClick = useRef(false)

  function clearPress() {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }

  function cancel() {
    clearPress()
    skipClick.current = true
  }

  useEffect(() => {
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('blur', cancel)
      clearPress()
    }
  }, [])

  return (
    <button type="button" className="goods-card"
      aria-label={label + ', card ' + position + (redrawn ? ', newly drawn' : '')}
      data-redrawn={redrawn || undefined}
      aria-description={onTap ? 'Space to select, Enter to enlarge' : 'Enter to enlarge'}
      aria-pressed={onTap ? selected : undefined}
      data-selected={selected || undefined}
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return
        clearPress()
        skipClick.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
        press.current = {
          x: event.clientX, y: event.clientY,
          timer: window.setTimeout(() => {
            cancel()
            onEnlarge()
          }, 450),
        }
      }}
      onPointerMove={event => {
        const start = press.current
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) cancel()
      }}
      onPointerCancel={cancel}
      onPointerUp={clearPress}
      onLostPointerCapture={clearPress}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault()
          if (!event.repeat) onEnlarge()
        }
      }}
      onClick={event => {
        if (event.detail && skipClick.current) return
        if (onTap) onTap()
        else if (!event.detail) onEnlarge()
      }}>
      {back && <img className="redraw-back" src={back} alt="" draggable={false} />}
      <img src={src} alt={label} draggable={false} />
    </button>
  )
}
