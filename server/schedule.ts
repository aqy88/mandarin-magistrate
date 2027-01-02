import { shuffled } from './shuffle.ts'
import type { ScheduledRound } from '../src/schedule'

export function scheduleOfficials(playerIds: readonly string[], seed?: number): ScheduledRound[] {
  if (playerIds.length < 3 || playerIds.length > 6 || new Set(playerIds).size !== playerIds.length) {
    throw new Error('Expected three to six distinct players.')
  }

  return scheduleForOrder(shuffled(playerIds, seed))
}

export function scheduleForOrder(order: readonly string[]): ScheduledRound[] {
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
function pairedSchedule([A, B, C, D, E, F]: readonly string[]): ScheduledRound[] {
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
