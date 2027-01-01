import type { TableSize } from './tableSize'

// Test fixtures only. The server determines the preset from the final table
// size at Start. Neither a room request nor a client-supplied seed selects it.
export function playtestSeeds(size: TableSize) {
  const seed = 1840 + size
  return { scheduleSeed: seed, deckSeed: seed + 10000 }
}
