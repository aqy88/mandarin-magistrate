import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PhoneView, RoundRequest } from './phone'
import { goods } from './goods'
import { image } from './cardArt'

type Stage = 'initial' | 'away' | 'landed' | 'settled'

function fly(card: HTMLElement, incoming: boolean, index: number) {
  const bounds = card.getBoundingClientRect()
  const distance = incoming ? -bounds.right - 32 : innerWidth - bounds.left + 32
  const offscreen = 'translate3d(' + distance + 'px, -12px, 0) rotate(' + (incoming ? -9 : 10) + 'deg)'
  const frames = incoming
    ? [offscreen, 'translate3d(3px, 0, 0) rotate(.6deg)', 'none']
    : ['none', offscreen]
  return card.animate({
    transform: frames,
    offset: incoming ? [0, .84, 1] : [0, 1],
    easing: incoming ? ['cubic-bezier(.16,.68,.27,1)', 'ease-out'] : 'cubic-bezier(.52,0,.84,.48)',
  }, { duration: incoming ? 460 : 340, delay: index * 48, fill: 'both' })
}

// Turn a single plane, swapping the art edge-on so WebKit never shows
// a mirrored face. Every slot starts on the same frame after the last landing.
function flip(card: HTMLElement) {
  const [back, face] = card.querySelectorAll('img')
  const timing = { duration: 440, delay: 140, fill: 'both' } as const
  const offset = [0, .499, .501, 1]
  return [
    card.animate({ transform: [
      'perspective(720px) translateZ(0) rotateY(0deg)',
      'perspective(720px) translateZ(36px) rotateY(90deg)',
      'perspective(720px) translateZ(0) rotateY(180deg)',
    ] }, { ...timing, easing: 'ease-in-out' }),
    back.animate({ opacity: [1, 1, 0, 0], offset }, timing),
    face.animate({ opacity: [0, 0, 1, 1], offset }, timing),
  ]
}

export function useRedraw(view: PhoneView, onLanded?: (request: RoundRequest) => void, previewArrival = false) {
  const grid = useRef<HTMLDivElement>(null)
  const { gameId, round, waiting, redrawing, ownDiscard } = view
  // A restored seat starts at the current snapshot, without replaying past flights.
  const [stage, setStage] = useState<Stage>(() => !waiting && !previewArrival ? 'settled' : ownDiscard ? 'away' : 'initial')
  const exchanged = !!ownDiscard?.length
  const timedOut = onLanded && !waiting && !redrawing
  // The developer room can replay a returning seat's exchange after the table advances.
  const showExchange = view.phase === 'Discard' || (!onLanded && view.phase === 'Declaration' && !view.ownDeclaration)
  const flight = !showExchange || !exchanged || timedOut || stage === 'settled' ? undefined
    : stage === 'initial' ? 'out' : waiting ? 'empty' : stage === 'landed' ? 'flip' : 'in'

  // Warm both sides while the merchant chooses cards.
  useEffect(() => {
    if (view.phase !== 'Discard' || view.merchantIds.length) return
    for (const id of ['back', ...goods.map(g => g.id)]) {
      const face = new Image()
      face.src = image(id)
    }
  }, [view.phase, view.merchantIds.length])

  useLayoutEffect(() => {
    if (!flight || flight === 'empty') return
    const next = flight === 'out' ? 'away' : flight === 'in' ? 'landed' : 'settled'
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
      setStage(flight === 'out' ? 'away' : 'settled')
      return
    }
    // Play the whole wave before changing faces, including for the last merchant
    // whose confirmation and replacement hand arrive in a single server message.
    const cards = [...grid.current!.querySelectorAll<HTMLElement>('[data-flight] .goods-card')]
    const animations = flight === 'flip' ? cards.flatMap(flip)
      : cards.reverse().map((card, i) => fly(card, flight === 'in', i))
    let active = true
    Promise.allSettled(animations.map(a => a.finished)).then(() => {
      if (active) setStage(next)
    })
    return () => {
      active = false
      animations.forEach(a => a.cancel())
    }
  }, [flight])

  useEffect(() => {
    if (redrawing && exchanged && stage === 'settled') onLanded?.({ gameId, round })
  }, [redrawing, exchanged, stage, onLanded, gameId, round])

  return { grid, flight }
}
