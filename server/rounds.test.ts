import { expect, it, vi } from 'vitest'
import { tableSizes, type TableSize } from '../src/tableSize'
import { advanceDeclarations } from './declaration'
import { createDeveloperRoom } from './developer'
import { confirmDiscard, redrawLanded } from './discard'
import { createGame, verifyGame, type Game } from './game'
import { confirmPayment, confirmReturn, decideInspection, settleBribe, settleInspection } from './inspection'
import { phoneView } from './phone'
import { prepareLastCrate } from './roundSample'
import { intermissionMs, openNextRound, scheduleNextRound } from './rounds'

function setup(capacity: TableSize = 6) {
  const players = Array.from({ length: capacity }, (_, i) => ({ id: String(i), name: String(i), connected: true }))
  return createGame({ capacity, players, code: 'ABCDEF', hostName: '0', occupied: capacity }, 42, 11)
}

function lastCrate(game: Game, final = false) {
  const player = game.players[prepareLastCrate(game, final)]
  const { gameId, round, playerId, inspectorId } = phoneView(game, player.id)
  return { player, crate: { gameId, round, merchantId: playerId, inspectorId: inspectorId! } }
}

it.each(tableSizes)('plays the full %i-seat schedule, serving exactly three times each', capacity => {
  const game = setup(capacity)
  const { player, crate } = lastCrate(game, true)
  const rounds = capacity === 6 ? 9 : capacity * 3
  expect(game.round).toBe(rounds)
  expect(game.discardHistory.size).toBe(rounds - 1)
  const before = game.players.map(p => p.turnsServed)
  decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'pass' })
  expect(game.roundEnd).toBeUndefined()
  expect(game.players.map(p => p.turnsServed)).toEqual(before)
  const handoff = { ...crate, type: 'return' } as const
  const stock = game.drawPile.length
  expect(confirmReturn(game, player.id, handoff)).toEqual({ changed: true })
  expect(confirmReturn(game, player.id, handoff)).toEqual({ changed: false })
  expect(game.discardHistory.size).toBe(rounds)
  expect(openNextRound(game, rounds)).toBe(false)
  expect(scheduleNextRound(game, vi.fn())).toBeUndefined()
  expect(game.drawPile).toHaveLength(stock)
  for (const p of game.players) {
    expect(p.turnsServed).toBe(3)
    expect(phoneView(game, p.id)).toMatchObject({ round: rounds, roundEnd: 'finished' })
    expect(p.warehouse.faceUp.length + p.warehouse.faceDown.length).toBe(rounds - 3)
    const official = game.schedule[rounds - 1].assignments.some(a => a.magistrate === p.id)
    expect(p.hand).toHaveLength(official ? 6 : 5)
  }
  verifyGame(game)
})

it('deals one per seat per pass, retains stock and clears only round state', () => {
  const game = setup()
  const [a, b] = game.schedule[0].assignments
  const merchants = game.players.filter(p => p.id !== a.magistrate && p.id !== b.magistrate)
  const round = { gameId: game.id, round: 1 }
  const discarded = merchants[0].hand[0]
  for (const [i, p] of merchants.entries()) {
    confirmDiscard(game, p.id, { ...round, cardIds: i ? [] : [discarded.id] })
  }
  redrawLanded(game, merchants[0].id, round)
  for (const [i, p] of merchants.entries()) {
    advanceDeclarations(game, p.id, { ...round, type: 'declare', good: 'tea',
      cardIds: p.hand.slice(0, i + 1).map(c => c.id) })
  }
  for (const p of [...merchants].reverse()) {
    const crate = { ...round, merchantId: p.id, inspectorId: phoneView(game, p.id).inspectorId! }
    decideInspection(game, p.id, { ...crate, type: 'decide', decision: 'pass' })
    expect(openNextRound(game, 1)).toBe(false)
    confirmReturn(game, p.id, { ...crate, type: 'return' })
  }
  expect(game.roundEnd).toBe('next')
  expect(game.players.map(p => p.turnsServed)).toEqual(game.players.map(p =>
    Number(p.id === a.magistrate || p.id === b.magistrate)))
  const kept = merchants.map(p => [...p.hand])
  const top = game.drawPile.slice(-10).reverse()
  const warehouses = structuredClone(game.players.map(p => p.warehouse))
  expect(openNextRound(game, 1)).toBe(true)
  expect(openNextRound(game, 1)).toBe(false)
  expect(confirmDiscard(game, merchants[0].id, { ...round, cardIds: [] })).toHaveProperty('error')
  const indices = [[0], [1, 4], [2, 5, 7], [3, 6, 8, 9]]
  for (const [i, p] of merchants.entries()) expect(p.hand).toEqual([...kept[i], ...indices[i].map(j => top[j])])
  expect(game.players.map(p => p.warehouse)).toEqual(warehouses)
  expect(game.discardHistory.get(1)?.get(merchants[0].id)?.[0].card).toEqual(discarded)
  for (const p of game.players) {
    const view = phoneView(game, p.id)
    expect(view).toMatchObject({ round: 2, phase: 'Discard', waiting: 4, redrawing: false })
    expect(view.hand).toHaveLength(6)
    expect(view.officials.map(o => o.id)).toEqual(game.schedule[1].assignments.map(a => a.magistrate))
    expect([view.ownDiscard, view.discardReport, view.ownDeclaration, view.inspection, view.claims, view.roundEnd].every(x => x === undefined)).toBe(true)
  }
  verifyGame(game)
})

it('waits for the last fine, pays once, and ignores duplicate timers and stale payments', () => {
  vi.useFakeTimers()
  try {
    const game = setup()
    const { player, crate } = lastCrate(game)
    const inspector = game.players.find(p => p.id === crate.inspectorId)!
    inspector.silver += player.silver
    player.silver = 0
    decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'inspect' })
    settleInspection(game, player.id, { ...crate, type: 'settle' })
    expect(phoneView(game, player.id).inspection?.state).toBe('payment')
    expect(openNextRound(game, 1)).toBe(false)
    expect(game.players.every(p => !p.turnsServed)).toBe(true)
    const request = { ...crate, type: 'pay' as const, goods: [] }
    expect(confirmPayment(game, player.id, request)).toEqual({ changed: true })
    const notify = vi.fn()
    scheduleNextRound(game, notify)
    scheduleNextRound(game, notify)
    vi.advanceTimersByTime(intermissionMs - 1)
    expect(game.round).toBe(1)
    vi.advanceTimersByTime(1)
    expect(notify).toHaveBeenCalledOnce()
    expect(game.round).toBe(2)
    expect(inspector.silver).toBe(100)
    expect(confirmPayment(game, player.id, request)).toHaveProperty('error')
    verifyGame(game)
  } finally { vi.useRealTimers() }
})

it('waits for the final bribe and recycles discards during the refill', () => {
  const game = setup()
  const { player, crate } = lastCrate(game)
  game.discardPile.push(...game.drawPile.splice(0, game.drawPile.length - 1))
  decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'bribe' })
  expect(openNextRound(game, 1)).toBe(false)
  const request = { ...crate, type: 'bribe' as const, amount: '3', goods: [], noPayment: false }
  expect(settleBribe(game, player.id, request)).toEqual({ changed: true })
  expect(settleBribe(game, player.id, request)).toEqual({ changed: false })
  expect(openNextRound(game, 1)).toBe(true)
  expect(game.discardPile).toHaveLength(0)
  expect(player.silver).toBe(47)
  expect(game.players.find(p => p.id === crate.inspectorId)?.silver).toBe(53)
  verifyGame(game)
})

it('cancels pending developer transitions on pause and reset', () => {
  vi.useFakeTimers()
  try {
    const notify = vi.fn()
    const control = createDeveloperRoom(notify)
    const sample = control({ type: 'sampleRound', final: false })
    if ('error' in sample) throw new Error(sample.error)
    const { gameId, round, playerId, inspectorId } = sample.phone!
    const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
    control({ type: 'phase', request: { ...crate, type: 'decide', decision: 'pass' } })
    control({ type: 'phase', request: { ...crate, type: 'return' } })
    expect(sample.phone!.roundEnd).toBe('next')
    control({ type: 'pause', paused: true })
    vi.advanceTimersByTime(intermissionMs)
    expect(sample.phone!.round).toBe(1)
    control({ type: 'pause', paused: false })
    control({ type: 'reset', capacity: 6 })
    vi.advanceTimersByTime(intermissionMs)
    expect(notify).not.toHaveBeenCalled()
  } finally { vi.useRealTimers() }
})

it('keeps the completed table intact when the supply cannot refill every hand', () => {
  const game = setup()
  const { player, crate } = lastCrate(game)
  // Four merchants each need one card, but only two cards remain.
  player.warehouse.faceUp.push(...game.drawPile.splice(0, game.drawPile.length - 2))
  decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'pass' })
  confirmReturn(game, player.id, { ...crate, type: 'return' })
  expect(game.roundEnd).toBe('shortage')
  const snapshot = structuredClone(game)
  expect(openNextRound(game, 1)).toBe(false)
  expect(game).toEqual(snapshot)
  verifyGame(game)
})
