import { randomInt } from 'node:crypto'

// Only developer tables and tests pass a seed. Live games use fresh random draws.
export function nextState(state: number) {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0
}

function seededIndex(seed: number) {
  let state = seed
  return (limit: number) => {
    state = nextState(state)
    return Math.floor(state / 2 ** 32 * limit)
  }
}

export function shuffled<T>(items: readonly T[], seed?: number): T[] {
  const index = seed === undefined ? (limit: number) => randomInt(limit) : seededIndex(seed)
  const order = [...items]
  for (let i = order.length - 1; i > 0; i--) {
    const j = index(i + 1)
    const previous = order[i]
    order[i] = order[j]
    order[j] = previous
  }

  return order
}
