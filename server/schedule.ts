import { randomInt } from 'node:crypto'
import type { ScheduledRound } from '../src/schedule'

// Only developer tables and tests pass a seed. Live games use fresh random draws.
function seededIndex(seed: number) {
  let state = seed
  return (limit: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor(state / 2 ** 32 * limit)
  }
}

export function scheduleOfficials(playerIds: readonly string[], seed?: number): ScheduledRound[] | undefined {
  if (playerIds.length === 6) return undefined // Paired assignments follow in M10.
  if (playerIds.length < 3 || playerIds.length > 5 || new Set(playerIds).size !== playerIds.length) {
    throw new Error('Expected three to five distinct players.')
  }

  const index = seed === undefined ? (limit: number) => randomInt(limit) : seededIndex(seed)
  const order = [...playerIds]
  for (let i = order.length - 1; i > 0; i--) {
    const j = index(i + 1)
    const previous = order[i]
    order[i] = order[j]
    order[j] = previous
  }

  return Array.from({ length: order.length * 3 }, (_, i) => {
    const magistrate = order[i % order.length]
    return {
      round: i + 1,
      rotation: Math.floor(i / order.length) + 1,
      assignments: [{ magistrate, merchants: order.filter(id => id !== magistrate) }],
    }
  })
}
