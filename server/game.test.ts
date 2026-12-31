import { expect, it } from 'vitest'
import { advanceDeclarations } from './declaration'
import { confirmDiscard } from './discard'
import { phoneView } from './phone'
import { tableSizes } from '../src/tableSize'
import { activeCards, dealOpening, verifyGame } from './game'
import { createRoomStore } from './rooms'
import { createDeveloperRoom } from './developer'

function start(capacity: typeof tableSizes[number]) {
  const rooms = createRoomStore()
  const result = rooms.create({ hostName: 'Host', capacity })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (let i = 1; i < capacity; i++) rooms.join({ code: room.code, name: String(i) })
  rooms.start(room)
  return { rooms, room, game: rooms.gameFor(room)! }
}

it.each(tableSizes)('deals all %i seats once and replays every card in order', capacity => {
  const { room, rooms, game } = start(capacity)
  expect(game.players.map(p => p.id)).toEqual(room.players.map(p => p.id))
  for (const p of game.players) {
    expect(p.hand).toHaveLength(6)
    expect(p.silver).toBe(50)
  }
  expect(game.discardPile).toEqual([])
  expect(game.drawPile).toHaveLength((capacity === 3 ? 156 : 204) - 6 * capacity)
  const cards = activeCards(game)
  expect(new Set(cards.map(c => c.id)).size).toBe(cards.length)
  if (capacity === 3) expect(cards.some(c => c.good === 'porcelain')).toBe(false)
  const original = structuredClone(game)
  rooms.start(room)
  expect(rooms.gameFor(room)).toEqual(original)
  const replay = dealOpening(JSON.parse(JSON.stringify(game.opening)))
  expect(replay.players).toEqual(original.players)
  expect(replay.drawPile).toEqual(original.drawPile)
  expect(game.schedule).toEqual(game.opening.schedule)
  for (const key of ['drawPile', 'opening', 'schedule']) {
    expect(room).not.toHaveProperty(key)
  }
  expect(JSON.stringify(room)).not.toContain('hand')
})

it('detects duplicate, missing and unaccounted cards and silver', () => {
  const { game } = start(3)
  const card = game.drawPile.pop()!
  expect(() => verifyGame(game)).toThrow('Missing')
  game.discardPile.push(card, card)
  expect(() => verifyGame(game)).toThrow('Duplicate')
  game.discardPile.pop()
  game.players[0].silver++
  expect(() => verifyGame(game)).toThrow('silver')
})

it.each(tableSizes)('reproduces the %i-seat developer deal after reset and retry', capacity => {
  const control = createDeveloperRoom()
  const run = () => {
    control({ type: 'reset', capacity })
    control({ type: 'start' })
    control({ type: 'start' })
    return Array.from({ length: capacity }, (_, seat) => {
      const view = control({ type: 'view', seat })
      if ('error' in view) throw new Error(view.error)
      expect(view.deal?.retries).toBe(1)
      expect(view.deal?.selectedHand).toHaveLength(6)
      expect(view.deck.unique).toBe(capacity === 3 ? 156 : 204)
      return view.deal
    })
  }
  expect(run()).toEqual(run())
})

it.each(tableSizes)('locks private choices once at %i seats without exchanging cards', capacity => {
  const { game } = start(capacity)
  const before = structuredClone(game)
  const { assignments } = game.schedule[0]
  const merchants = assignments.flatMap(a => a.merchants)
  const id = merchants[0]
  const hand = phoneView(game, id).hand.map(card => card.id)
  const choice = { gameId: game.id, round: game.round, cardIds: hand.slice(0, 5) }
  const keep = { ...choice, cardIds: [] }

  for (const a of assignments) {
    expect(confirmDiscard(game, a.magistrate, keep)).toHaveProperty('error')
  }
  for (const request of [
    { ...choice, round: 2 }, { ...choice, gameId: 'stale' }, { ...choice, cardIds: hand },
    { ...choice, cardIds: [hand[0], hand[0]] }, { ...choice, cardIds: [phoneView(game, merchants[1]).hand[0].id] },
  ]) {
    expect(confirmDiscard(game, id, request)).toHaveProperty('error')
  }
  expect(game).toEqual(before)
  expect(confirmDiscard(game, id, choice)).toEqual({ changed: true })
  expect(confirmDiscard(game, id, { ...choice, cardIds: [...choice.cardIds].reverse() })).toEqual({ changed: false })
  expect(confirmDiscard(game, id, keep)).toHaveProperty('error')
  for (const player of game.players) {
    const view = phoneView(game, player.id)
    expect(view.discardReport).toBeUndefined()
    expect(view.waiting).toBe(merchants.length - 1)
    expect(view.confirmedIds).toEqual(player.id === id ? choice.cardIds : undefined)
  }
  for (const other of merchants.slice(1)) {
    expect(confirmDiscard(game, other, keep)).toEqual({ changed: true })
    expect(phoneView(game, other).confirmedIds).toEqual([])
  }
  expect(phoneView(game, id).waiting).toBe(0)
  const report = game.players.filter(p => merchants.includes(p.id)).map(p => ({
    playerId: p.id,
    goods: p.id === id ? p.hand.slice(0, 5).map(c => c.good) : [],
  }))
  for (const a of assignments) expect(phoneView(game, a.magistrate).discardReport).toEqual(report)
  for (const merchant of merchants) expect(phoneView(game, merchant).discardReport).toBeUndefined()
  expect(game).toEqual({ ...before, discardChoices: game.discardChoices })
})

it.each(tableSizes)('requires every official and reveals only completed claims at %i seats', capacity => {
  const { game } = start(capacity)
  const original = structuredClone(activeCards(game))
  const officials = game.schedule[0].assignments.map(a => a.magistrate)
  const merchants = game.players.filter(p => !officials.includes(p.id))
  const [first, second] = merchants
  const base = { gameId: game.id, round: game.round }
  const proceed = { ...base, type: 'processDeclarations' } as const
  const declare = { ...base, type: 'declare' as const, good: 'silk' as const,
    cardIds: first.hand.slice(1, 4).map(c => c.id) }
  const discarded = first.hand[0].id
  expect(advanceDeclarations(game, officials[0], proceed)).toHaveProperty('error')
  expect(advanceDeclarations(game, first.id, declare)).toHaveProperty('error')
  for (const p of merchants) {
    confirmDiscard(game, p.id, { ...base, cardIds: p === first ? [discarded] : [] })
  }
  expect(advanceDeclarations(game, first.id, proceed)).toHaveProperty('error')
  expect(advanceDeclarations(game, officials[0], { ...proceed, round: 2 })).toHaveProperty('error')
  for (const id of officials) {
    expect(game.phase).toBe('Discard')
    expect(advanceDeclarations(game, id, proceed)).toEqual({ changed: true })
    expect(advanceDeclarations(game, id, proceed)).toEqual({ changed: false })
  }
  expect(game.phase).toBe('Declaration')
  expect(advanceDeclarations(game, officials[0], declare)).toHaveProperty('error')
  for (const cardIds of [[], [discarded], [second.hand[0].id], Array(2).fill(first.hand[1].id)]) {
    expect(advanceDeclarations(game, first.id, { ...declare, cardIds })).toHaveProperty('error')
  }
  expect(advanceDeclarations(game, first.id, { ...declare, good: 'salt' })).toHaveProperty('error')
  if (capacity === 3) expect(advanceDeclarations(game, first.id, { ...declare, good: 'porcelain' })).toHaveProperty('error')
  expect(advanceDeclarations(game, first.id, declare)).toEqual({ changed: true })
  expect(advanceDeclarations(game, first.id, declare)).toEqual({ changed: false })
  expect(advanceDeclarations(game, first.id, { ...declare, good: 'tea' })).toHaveProperty('error')
  for (const p of game.players) {
    const phone = phoneView(game, p.id)
    expect(phone.claims).toBeUndefined()
    expect(phone.ownDeclaration?.cardIds).toEqual(p === first ? declare.cardIds : undefined)
  }
  for (const p of merchants.slice(1)) {
    expect(advanceDeclarations(game, p.id, { ...declare, good: 'tea', cardIds: p.hand.map(c => c.id) })).toEqual({ changed: true })
  }
  for (const p of game.players) {
    const phone = phoneView(game, p.id)
    expect(phone.claims).toEqual(merchants.map(m => ({
      playerId: m.id, count: m === first ? 3 : 6, good: m === first ? 'silk' : 'tea',
    })))
    if (p !== first) expect(JSON.stringify(phone)).not.toContain(declare.cardIds[0])
    if (!officials.includes(p.id)) expect(phone.discardReport).toBeUndefined()
  }
  expect(activeCards(game)).toEqual(original)
})
