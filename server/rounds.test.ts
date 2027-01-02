import { expect, it, vi } from 'vitest'
import { tableSizes, type TableSize } from '../src/tableSize'
import { advanceDeclarations } from './declaration'
import { advanceRound } from './advance'
import { drawCard, acknowledgeNotice } from './supply'
import { goods, copiesFor } from '../src/goods'
import { finalScores } from './scoring'
import { confirmDiscard, redrawLanded } from './discard'
import { createGame, verifyGame, type Game } from './game'
import { confirmPayment, confirmReturn, decideInspection, settleBribe, settleInspection } from './inspection'
import { phoneView } from './phone'
import { prepareLastCrate } from './roundSample'
import { openNextRound } from './rounds'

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

it('waits for the last fine, pays once, and ignores duplicate advances and stale payments', () => {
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
    const other = game.players.find(p => p !== player)!
    const review = structuredClone(phoneView(game, other.id))
    vi.advanceTimersByTime(60000)
    expect(game.round).toBe(1)
    expect(advanceRound(game, player.id, crate)).toEqual({ changed: true })
    expect(advanceRound(game, player.id, crate)).toEqual({ changed: false })
    expect(phoneView(game, other.id)).toEqual(review)
    expect(advanceRound(game, other.id, crate)).toEqual({ changed: true })
    expect(phoneView(game, other.id).round).toBe(2)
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

it('rejects premature advances, preserves private reviews and allows early discards', () => {
  const game = setup()
  const { player, crate } = lastCrate(game)
  expect(advanceRound(game, player.id, crate)).toHaveProperty('error')
  decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'pass' })
  confirmReturn(game, player.id, { ...crate, type: 'return' })
  const reviews = game.players.map(p => structuredClone(phoneView(game, p.id)))
  const id = game.schedule[1].assignments[0].merchants[0]
  expect(advanceRound(game, id, { ...crate, gameId: 'wrong' })).toHaveProperty('error')
  advanceRound(game, id, crate)
  expect(confirmDiscard(game, id, { gameId: game.id, round: 2, cardIds: [] })).toEqual({ changed: true })
  for (const old of reviews.filter(v => v.playerId !== id)) {
    expect(phoneView(game, old.playerId)).toEqual(old)
    expect(advanceRound(game, old.playerId, crate)).toEqual({ changed: true })
    expect(phoneView(game, old.playerId)).toMatchObject({ round: 2, waiting: 3 })
  }
  expect(game.reviews.size).toBe(0)
  verifyGame(game)
})

it.each([2, 4])('fires on exact or partial refill with %i ordinary cards and generates only missing draws', left => {
  const game = setup()
  const { player, crate } = lastCrate(game)
  player.warehouse.faceUp.push(...game.drawPile.splice(0, game.drawPile.length - left))
  decideInspection(game, player.id, { ...crate, type: 'decide', decision: 'pass' })
  confirmReturn(game, player.id, { ...crate, type: 'return' })
  expect(openNextRound(game, 1)).toBe(true)
  expect(game.gunboats).toBe(true)
  expect(game.extras).toHaveLength(4 - left)
  const merchants = game.schedule[1].assignments.flatMap(a => a.merchants)
  const discarded = game.players.find(p => p.id === merchants[0])!.hand.slice(0, 2)
  for (const [i, id] of merchants.entries()) {
    confirmDiscard(game, id, { gameId: game.id, round: 2, cardIds: i ? [] : discarded.map(c => c.id) })
  }
  expect(game.discardPile).toEqual(discarded)
  expect(game.extras).toHaveLength(6 - left)
  expect(game.drawPile).toHaveLength(0)
  expect(game.players.every(p => p.hand.length === 6)).toBe(true)
  verifyGame(game)
})

it.each(tableSizes)('samples every original deck position uniformly with replacement at %i seats', size => {
  const game = setup(size)
  game.players[0].warehouse.faceUp.push(...game.drawPile.splice(0))
  const cards = game.opening.deck.map((_, i) => drawCard(game, n => {
    expect(n).toBe(game.opening.deck.length)
    return i
  }))
  for (const g of goods) expect(cards.filter(c => c.good === g.id)).toHaveLength(copiesFor(g, size))
  const another = drawCard(game, () => 0)
  expect(another.good).toBe(cards[0].good)
  expect(another.id).not.toBe(cards[0].id)
  game.players[0].warehouse.faceUp.push(...cards, another)
  verifyGame(game)
})

it('deals 18 extras to start round 9 and preserves the final hand without leaking card origin', () => {
  const game = setup(5)
  prepareLastCrate(game, false, 'deal')
  expect(game.round).toBe(9)
  expect(game.extras).toHaveLength(18)
  expect(game.players.flatMap(p => [...p.warehouse.faceUp, ...p.warehouse.faceDown])).toHaveLength(192)
  for (const p of game.players) {
    const view = phoneView(game, p.id)
    expect(view).toMatchObject({ gunboats: true, phase: 'Discard' })
    expect(view.hand).toHaveLength(6)
    expect(view.hand.every(c => Object.keys(c).sort().join() === 'good,id')).toBe(true)
    expect(view).not.toHaveProperty('extras')
    expect(view.scores).toBeUndefined()
    expect(phoneView(game, p.id)).toEqual(view)
  }
  verifyGame(game)
})

it('scores the final Gunboats crate once, revealing contraband and preventing round 10', () => {
  const game = setup(5)
  const p = game.players[prepareLastCrate(game, false, 'last')]
  const inspectorId = phoneView(game, p.id).inspectorId!
  const crate = { gameId: game.id, round: 9, inspectorId, merchantId: p.id }
  decideInspection(game, p.id, { ...crate, type: 'decide', decision: 'pass' })
  expect(game.scores).toBeUndefined()
  confirmReturn(game, p.id, { ...crate, type: 'return' })
  const scores = game.scores
  expect(scores).toHaveLength(5)
  expect(game.players.some(player => player.turnsServed < 3)).toBe(true)
  expect(confirmReturn(game, p.id, { ...crate, type: 'return' })).toEqual({ changed: false })
  expect(game.scores).toBe(scores)
  expect(openNextRound(game, 9)).toBe(false)
  expect(advanceRound(game, p.id, crate)).toHaveProperty('error')
  for (const player of game.players) {
    const view = phoneView(game, player.id)
    expect(view.roundEnd).toBe('finished')
    expect(view.warehouses.every(w => w.hiddenCount === 0)).toBe(true)
    expect(view.warehouses.flatMap(w => w.faceUp)).toHaveLength(216)
  }
  verifyGame(game)
})

it('splits both kinds of ties, counts hidden goods, excludes empty holdings and skips tied ranks', () => {
  const game = setup(5)
  const [a,b,c,d] = game.players
  function stock(p: typeof a, good: 'silk' | 'camphor' | 'tea' | 'salt', hidden = false) {
    const index = game.drawPile.findIndex(c => c.good === good)
    p.warehouse[hidden ? 'faceDown' : 'faceUp'].push(game.drawPile.splice(index, 1)[0])
  }
  for (const p of [a,b,c]) {
    stock(p, 'camphor', p === b)
    stock(p, 'silk')
  }
  stock(a, 'silk')
  stock(d, 'tea')
  stock(d, 'salt', true)
  const scores = finalScores(game)
  expect(scores.map(s => s.total)).toEqual([79, 78, 67, 67, 50])
  expect(scores.map(s => s.rank)).toEqual([1, 2, 3, 3, 5])
  expect(scores[2].honors).toEqual([{ good: 'camphor', silver: 8, place: 1, tied: true }, { good: 'silk', silver: 2, place: 2, tied: true }])
  expect(scores[1].honors).toEqual([{ good: 'tea', silver: 20, place: 1, tied: false }])
  expect(scores[4].honors).toEqual([])
  verifyGame(game)
})

it.each(tableSizes)('announces the scheduled final round to every %i-seat phone without changing the supply', capacity => {
  const game = setup(capacity)
  const merchant = game.players[prepareLastCrate(game, 'penultimate')]
  const { gameId, round, playerId, inspectorId } = phoneView(game, merchant.id)
  const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
  decideInspection(game, playerId, { ...crate, type: 'decide', decision: 'pass' })
  confirmReturn(game, playerId, { ...crate, type: 'return' })
  const notice = { gameId, type: 'notice' } as const
  expect(acknowledgeNotice(game, playerId, notice)).toHaveProperty('error')
  expect(phoneView(game, playerId).gunboatNotice).toBeUndefined()
  const [first, ...others] = game.players
  expect(advanceRound(game, first.id, { gameId, round })).toEqual({ changed: true })
  expect(game.round).toBe(game.schedule.length)
  expect(game.gunboats).toBe(false)
  expect(game.extras).toHaveLength(0)
  expect(phoneView(game, first.id).gunboatNotice).toBe(true)
  for (const p of others) {
    expect(phoneView(game, p.id).round).toBe(round)
    expect(phoneView(game, p.id).gunboatNotice).toBeUndefined()
    expect(acknowledgeNotice(game, p.id, notice)).toHaveProperty('error')
    advanceRound(game, p.id, { gameId, round })
    expect(phoneView(game, p.id).gunboatNotice).toBe(true)
    expect(acknowledgeNotice(game, p.id, notice)).toEqual({ changed: true })
    expect(acknowledgeNotice(game, p.id, notice)).toEqual({ changed: false })
    expect(phoneView(game, p.id).gunboatNotice).toBeUndefined()
    expect(phoneView(game, p.id).finalRound).toBe(true)
  }
})
