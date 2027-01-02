import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PhoneView, RoundRequest } from './phone'
import type { RoomView } from './room'
import { goods } from './goods'
import { image } from './cardArt'

// The server appends refills after the surviving cards. Remember only the
// slot boundary across round screens. A restored phone has no pending deal.
export function useRoundDeal(room?: RoomView, view?: PhoneView) {
  const [next, setNext] = useState<{ code: string; round: number; from: number; player?: string }>()
  const code = room?.code
  const lobby = room && !room.gameId
  const remaining = view?.roundEnd === 'next' ? view.hand.length : undefined
  useLayoutEffect(() => {
    if (!code) setNext(undefined)
    else if (lobby) {
      const back = new Image()
      back.src = image('back')
      setNext({ code, round: 1, from: 0 })
    } else if (remaining !== undefined && view) {
      setNext({ code, round: view.round + 1, from: remaining, player: view.playerId })
    }
  }, [code, lobby, remaining, view?.round, view?.playerId])
  if (next && next.code === code && next.round === view?.round &&
      (!next.player || next.player === view.playerId)) return next.from
}

type Stage = 'deal' | 'turn' | 'initial' | 'away' | 'landed' | 'settled'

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

export function useRedraw(view: PhoneView, onLanded?: (request: RoundRequest) => void, previewArrival = false, dealFrom?: number) {
  const grid = useRef<HTMLDivElement>(null)
  const { gameId, round, waiting, redrawing, ownDiscard } = view
  const [stage, setStage] = useState<Stage>(() => {
    if (view.phase === 'Discard' && !ownDiscard && dealFrom !== undefined && dealFrom < view.hand.length) return 'deal'
    return !waiting && !previewArrival ? 'settled' : ownDiscard ? 'away' : 'initial'
  })
  const dealing = (stage === 'deal' || stage === 'turn') && view.phase === 'Discard'
  const exchanged = !!ownDiscard?.length
  const timedOut = onLanded && !waiting && !redrawing
  // The developer room can replay a returning seat's exchange after the table advances.
  const showExchange = view.phase === 'Discard' || (!onLanded && view.phase === 'Declaration' && !view.ownDeclaration)
  const flight = dealing ? (view.gunboatNotice ? 'empty' : stage === 'deal' ? 'in' : 'flip')
    : !showExchange || !exchanged || timedOut || stage === 'settled' ? undefined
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
    // After the opening wave, leave the discard animation ready to start.
    const finished = dealing ? 'initial' : flight === 'out' ? 'away' : 'settled'
    const next = flight === 'in' ? (dealing ? 'turn' : 'landed') : finished
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
      setStage(finished)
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
  }, [flight, dealing])

  useEffect(() => {
    if (redrawing && exchanged && stage === 'settled') onLanded?.({ gameId, round })
  }, [redrawing, exchanged, stage, onLanded, gameId, round])

  return { grid, flight, dealing }
}
