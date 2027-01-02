import { expect, it, vi } from 'vitest'
import { advanceRound } from './advance'
import { advanceDeclarations } from './declaration'
import { confirmDiscard, redrawLanded, watchRedraws } from './discard'
import { activeCards, dealOpening } from './game'
import { confirmReturn, decideInspection, inspectWarehouse, settleBribe, settleInspection } from './inspection'
import { phoneView } from './phone'
import { createRoomStore } from './rooms'
import { prepareLastCrate } from './roundSample'
import type { SnapshotV1 } from './snapshotV1'

function table(capacity: 3 | 6 = 3) {
  const store = createRoomStore()
  const result = store.create({ hostName: 'Andy', capacity })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (const name of ['Lin', 'Mei', 'Sam', 'Alex', 'Lily'].slice(0, capacity - 1)) {
    store.join({ name, code: room.code })
  }
  store.start(room)
  const game = store.gameFor(room)!
  const round = { gameId: game.id, round: game.round }
  return { room, store, game, round, save: () => store.snapshot(room) }
}

function restore(json: string) {
  const store = createRoomStore()
  const room = store.restore(json)
  return { store, room, game: store.gameFor(room)! }
}

it('rebuilds lobby getters and invitations with all seats offline and no session data', () => {
  const store = createRoomStore()
  const result = store.create({ capacity: 3, hostName: 'Andy' })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  const { code, inviteId } = room
  store.join({ code, name: '林' })
  const json = store.snapshot(room)
  expect(json).not.toMatch(/connected|socketId|token|occupied|gameId/)
  store.close(room)
  expect(() => store.snapshot(room)).toThrow(/closed/)
  const lobby = store.restore(json)
  expect(lobby).toMatchObject({ hostName: 'Andy', code, inviteId, occupied: 2 })
  expect(lobby.players.every(p => !p.connected)).toBe(true)
  expect(store.join({ code, inviteId, name: 'Mei' })).toHaveProperty('room.occupied', 3)
  expect(store.start(lobby)).toHaveProperty('error')
  lobby.players.forEach(p => { p.connected = true })
  store.start(lobby)
  expect(lobby.gameId).toBe(store.gameFor(lobby)!.id)
  expect(room.gameId).toBeUndefined()
  expect(store.gameFor(room)).toBeUndefined()
  expect(store.start(room)).toHaveProperty('error')
  expect(() => store.restore(json)).toThrow(/already in use/)
  expect(store.gameFor(lobby)!.players).toHaveLength(3)
})

it('preserves the unseeded opening, card identity and frozen roster independently of later mutations', () => {
  const { game, save } = table()
  const before = save()
  const restored = restore(before)
  expect(restored.game).toEqual(game)
  expect(restored.game.supplyState).toBeUndefined()
  expect(Object.isFrozen(restored.game.roster.playerIds)).toBe(true)
  expect(Object.isFrozen(restored.game.opening.deck)).toBe(true)
  expect(dealOpening(restored.game.opening).players).toEqual(game.players)
  const catalog = new Set(restored.game.opening.deck)
  expect(activeCards(restored.game).every(card => catalog.has(card))).toBe(true)
  game.drawPile.reverse()
  expect(save()).not.toBe(before)
  expect(restored.store.snapshot(restored.room)).toBe(before)
  expect(JSON.stringify(restored.room)).not.toMatch(/deck|drawPile|hand|warehouse|reviews/)
})

it('resumes the pending animation timeout without exchanging a second time', () => {
  const { game, round, save } = table()
  const [a, b] = game.schedule[0].assignments[0].merchants
  const discard = { ...round, cardIds: [game.players.find(p => p.id === a)!.hand[0].id] }
  confirmDiscard(game, a, discard)
  confirmDiscard(game, b, { ...round, cardIds: [] })
  const next = restore(save()).game
  expect(next.pendingRedraws).toEqual(new Set([a]))
  expect(confirmDiscard(next, a, discard)).toEqual({ changed: false })
  vi.useFakeTimers()
  try {
    const notify = vi.fn()
    watchRedraws(next, notify)
    vi.advanceTimersByTime(3000)
    expect(notify).toHaveBeenCalledOnce()
    expect(redrawLanded(next, a, round)).toBe(false)
    expect(next.phase).toBe('Declaration')
    expect(next.players).toEqual(game.players)
    expect(next.drawPile).toEqual(game.drawPile)
    expect(next.discardPile).toEqual(game.discardPile)
  } finally {
    vi.useRealTimers()
  }
})

it('restores simultaneous inspections and keeps a shared warehouse private to its assigned official', () => {
  const { game, round, save } = table(6)
  const assignments = game.schedule[0].assignments
  const merchants = assignments.flatMap(a => a.merchants)
  for (const id of merchants) confirmDiscard(game, id, { ...round, cardIds: [] })
  for (const id of merchants) {
    const [card] = game.players.find(p => p.id === id)!.hand
    advanceDeclarations(game, id, { ...round, type: 'declare', good: 'tea', cardIds: [card.id] })
  }
  const [a, b] = assignments.map(({ magistrate, merchants }) =>
    ({ ...round, inspectorId: magistrate, merchantId: merchants[0] }))
  decideInspection(game, a.merchantId, { ...a, type: 'decide', decision: 'bribe' })
  decideInspection(game, b.merchantId, { ...b, type: 'decide', decision: 'inspect' })
  inspectWarehouse(game, a.merchantId, { ...a, type: 'warehouse', action: 'share', version: 0 })
  const next = restore(save()).game
  for (const p of next.players) {
    const view = phoneView(next, p.id)
    expect(view).toEqual(phoneView(game, p.id))
    expect(!!view.warehouseInspection).toBe(p.id === a.inspectorId)
  }
  expect(phoneView(next, b.merchantId).inspection?.state).toBe('revealed')
  const bribe = { ...a, type: 'bribe' as const, amount: '5', goods: [], noPayment: false }
  expect(settleBribe(next, a.merchantId, bribe)).toEqual({ changed: true })
  expect(phoneView(next, a.inspectorId).warehouseInspection).toBeUndefined()
  expect(settleInspection(next, b.merchantId, { ...b, type: 'settle' })).toEqual({ changed: true })
})

function finishRound(final: boolean) {
  const state = table()
  const { game } = state
  const merchantId = game.players[prepareLastCrate(game, final)].id
  const crate = { gameId: game.id, round: game.round, merchantId, inspectorId: phoneView(game, merchantId).inspectorId! }
  decideInspection(game, merchantId, { ...crate, type: 'decide', decision: 'pass' })
  confirmReturn(game, merchantId, { ...crate, type: 'return' })
  return state
}

it('keeps rematches linked across separate restores but never follows a reused word', () => {
  const { room, store, save } = finishRound(true)
  const replay = store.rematch(room, room.players[0])
  if (!('room' in replay)) throw new Error('Expected a new lobby')
  const previous = save()
  const next = store.snapshot(replay.room)
  const fresh = createRoomStore(() => replay.room.code)
  const scores = fresh.restore(previous)
  const lobby = fresh.restore(next)
  expect(fresh.rematch(scores, scores.players[1])).toHaveProperty('room', lobby)
  fresh.close(lobby)
  fresh.create({ hostName: 'Andy', capacity: 3 })
  expect(fresh.rematch(scores, scores.players[2])).toHaveProperty('error')
})

it('rejects unsupported, malformed and inconsistent snapshots without reserving the code', () => {
  const { save, room } = table()
  const original = save()
  const store = createRoomStore()
  expect(() => store.restore('{')).toThrow()
  expect(() => store.restore('{"version":2}')).toThrow(/version/)
  const changes: ((s: SnapshotV1) => void)[] = [
    s => { s.room.players[1].id = s.room.players[0].id },
    s => { s.room.players.reverse() },
    s => { s.game!.drawPile.pop() },
    s => { s.game!.drawPile[0] = s.game!.players[0].hand[0] },
    s => { s.game!.players[1].silver++ },
    s => { s.game!.schedule[0].assignments[0].merchants = [] },
    s => { s.game!.phase = 'Inspection' },
    s => { s.game!.pendingRedraws.push('stranger') },
    s => { Object.assign(s.room, { token: 'private' }) },
  ]
  for (const change of changes) {
    const snapshot = JSON.parse(original)
    change(snapshot)
    expect(() => store.restore(JSON.stringify(snapshot))).toThrow()
  }
  expect(store.restore(original).gameId).toBe(room.gameId)
})

it('rejects another seat’s review and a hidden warehouse in a public row', () => {
  const { game, save, round } = finishRound(false)
  advanceRound(game, game.players[0].id, round)
  const saved: SnapshotV1 = JSON.parse(save())
  const [a, b] = saved.game!.reviews
  const view = a[1]
  a[1] = b[1]
  expect(() => restore(JSON.stringify(saved))).toThrow(/review owner/)
  a[1] = view
  view.warehouses[0].ownHidden = ['salt']
  expect(() => restore(JSON.stringify(saved))).toThrow(/review warehouse/)
})
