import { goods } from './goods'
import type { Score } from './phone'
import './medals.css'

// Engraving paths are drawn on a 64-unit field so the cut and highlight
// stay aligned when the standings shrink to a narrow phone.
const engraving = {
  tea: 'M8 27Q32 33 56 27Q54 43 39 47H25Q10 43 8 27ZM23 47V51Q32 53 41 51V47 M8 27Q32 22 56 27 M29 21C29 11 39 7 46 8Q45 22 29 21ZM29 21L39 13 M25 20Q15 20 13 11Q24 9 25 20Z',
  camphor: 'M6 44L15 36L20 26L27 22L34 11L41 24L47 28L52 39L59 45Q35 53 6 44Z M17 39L25 35L29 28 M34 15L33 25L38 30L42 39 M26 43L31 39 M36 35L35 34 M47 42L48 43 M11 51L15 52 M50 52L53 51',
  porcelain: 'M21 7H43Q36 15 39 22C40 27 51 27 50 36Q49 45 41 52L43 56H21L23 52Q15 45 14 36C13 27 24 27 25 22Q28 15 21 7Z M26 17H38 M24 24Q32 26 40 24 M15 33Q32 29 49 33 M21 48Q32 51 43 48 M32 34L37 40L32 46L27 40Z M17 39L21 41L24 37 M40 37L43 41L47 39',
  silk: 'M11 30L37 13C45 8 58 22 52 31L29 48 M11 30C2 37 19 59 29 48C37 39 19 23 11 30Z M17 41C21 48 29 42 21 36Q14 31 12 38 M21 30L44 15 M32 40L53 25 M32 23Q40 25 41 34 M36 38L48 42L55 36 M29 48L45 53L57 44L48 42 M41 47L45 48',
}

export function HonorMedal({ award, index }: { award: Pick<Score['honors'][number], 'good' | 'place' | 'silver'>; index?: number }) {
  const good = goods.find(g => g.id === award.good)
  if (good?.category !== 'legal') return null
  const label = good.name + ' · ' + (award.place === 1 ? 'First' : 'Second') + ' Merchant · +' + award.silver
  const path = engraving[good.id]
  return <span role="img" title={label} aria-label={label} data-good={good.id}
    data-place={award.place} className={index === undefined ? 'medal' : 'medal stamp'}
    style={index === undefined ? undefined : { animationDelay: (150 + index * 330) + 'ms' }}>
    <svg aria-hidden="true" viewBox="0 0 64 64" fill="none" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke="var(--glint)" transform="translate(0 2.4)" />
      <path d={path} stroke="currentColor" />
    </svg>
  </span>
}
