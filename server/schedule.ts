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

export function scheduleOfficials(playerIds: readonly string[], seed?: number): ScheduledRound[] {
  if (playerIds.length < 3 || playerIds.length > 6 || new Set(playerIds).size !== playerIds.length) {
    throw new Error('Expected three to six distinct players.')
  }

  const index = seed === undefined ? (limit: number) => randomInt(limit) : seededIndex(seed)
  const order = [...playerIds]
  for (let i = order.length - 1; i > 0; i--) {
    const j = index(i + 1)
    const previous = order[i]
    order[i] = order[j]
    order[j] = previous
  }

  if (order.length === 6) return pairedSchedule(order)

  return Array.from({ length: order.length * 3 }, (_, i) => {
    const magistrate = order[i % order.length]
    return {
      round: i + 1,
      rotation: Math.floor(i / order.length) + 1,
      assignments: [{ role: 'Magistrate', magistrate, merchants: order.filter(id => id !== magistrate) }],
    }
  })
}

// Section 3. Each triple contains the official followed by their two merchants.
function pairedSchedule([A, B, C, D, E, F]: string[]): ScheduledRound[] {
  const pairs = [
    [[A, D, F], [B, C, E]],
    [[C, A, E], [D, B, F]],
    [[E, B, D], [F, A, C]],
    [[C, D, F], [A, B, E]],
    [[D, A, C], [F, B, E]],
    [[B, D, F], [E, A, C]],
    [[A, C, F], [D, B, E]],
    [[F, C, D], [B, A, E]],
    [[E, D, F], [C, A, B]],
  ] as const
  return pairs.map((pair, i) => ({
    round: i + 1,
    rotation: Math.floor(i / 3) + 1,
    assignments: pair.map(([magistrate, ...merchants], position) => ({
      role: position === 0 ? 'Magistrate' : 'Sub-Magistrate',
      magistrate,
      merchants,
    })),
  }))
}
