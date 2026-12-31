import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { image } from './cardArt'
import { goods, type GoodId } from './goods'
import type { InspectionResult } from './phone'
import { InspectionVerdict } from './InspectionVerdict'
import './reveal.css'

type Props = {
  name: string
  declared: string
  cards: GoodId[]
  result: InspectionResult
  animate: boolean
  blocked: boolean
  error?: string
  onNext: () => void
  enlarge: (good: GoodId) => void
}

export function CrateReveal({ name, declared, cards, result, animate, enlarge, blocked, error, onNext }: Props) {
  const grid = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState(() =>
    animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'loading' : 'complete')
  const [review, setReview] = useState(false)
  const complete = stage === 'complete'
  const columns = cards.length === 4 ? 2 : Math.min(cards.length, 3)

  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  useLayoutEffect(() => {
    if (complete) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let active = true
    const skip = () => {
      active = false
      setStage('complete')
    }
    // Start all flights on the same clock, once the ship and every face can paint.
    // A missing image or a stalled download must never hold the inspection open.
    const timeout = window.setTimeout(skip, 2500)
    const images = [...grid.current!.querySelectorAll('img')]
    Promise.all(images.map(img => img.decode())).then(() => {
      window.clearTimeout(timeout)
      if (active) setStage('playing')
    }, () => { if (active) skip() })
    motion.addEventListener('change', skip)
    return () => {
      active = false
      window.clearTimeout(timeout)
      motion.removeEventListener('change', skip)
    }
  }, [complete])

  return <>
    <article className="crate-reveal" data-stage={stage} aria-labelledby="crate-title"
      style={{ '--count': cards.length, '--columns': columns } as CSSProperties}>
      <h2 id="crate-title"><span><bdi>{name}</bdi>’s Crate</span></h2>
      <div ref={grid} className="reveal-grid" aria-hidden={!complete} inert={!complete}>
        {cards.map((good, index) => {
          const label = goods.find(g => g.id === good)!.name
          return (
            <button className="reveal-slot" key={index} style={{ '--index': index } as CSSProperties}
              aria-label={'Enlarge ' + label + ', card ' + (index + 1)} aria-haspopup="dialog"
              onClick={() => enlarge(good)}>
              <span className="reveal-card">
                {!complete && <img className="reveal-back" src={image('back')} alt="" draggable={false} />}
                <img className="reveal-face" src={image(good)} alt={label} draggable={false} />
              </span>
            </button>
          )
        })}
      </div>
      <p className="reveal-claim" onAnimationStart={() => setStage('complete')}>
        Declared <strong>{cards.length} {declared}</strong>
      </p>
      {review && <button className="review-verdict" onClick={() => setReview(false)}>View Result</button>}
    </article>
    {complete && !review && <InspectionVerdict result={result} blocked={blocked} error={error}
      onNext={onNext} onReview={() => setReview(true)} />}
  </>
}
