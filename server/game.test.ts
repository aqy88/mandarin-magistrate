import { expect, it, vi } from 'vitest'
import { confirmReturn, decideInspection, settleInspection } from './inspection'
import { advanceDeclarations } from './declaration'
import { confirmDiscard, redrawLanded, watchRedraws } from './discard'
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

it.each(tableSizes)('exchanges once after the final private choice at %i seats', capacity => {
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
    expect(view.ownDiscard).toEqual(player.id === id
      ? player.hand.slice(0, 5).map(({ good }, slot) => ({ good, slot })) : undefined)
  }
  for (const other of merchants.slice(1)) {
    expect(game).toEqual({ ...before, discardChoices: game.discardChoices })
    expect(confirmDiscard(game, other, keep)).toEqual({ changed: true })
    expect(phoneView(game, other).ownDiscard).toEqual([])
  }
  expect(phoneView(game, id).waiting).toBe(0)
  const report = before.players.filter(p => merchants.includes(p.id)).map(p => ({
    playerId: p.id,
    goods: p.id === id ? p.hand.slice(0, 5).map(c => c.good) : [],
  }))
  for (const a of assignments) expect(phoneView(game, a.magistrate).discardReport).toEqual(report)
  for (const merchant of merchants) expect(phoneView(game, merchant).discardReport).toBeUndefined()
  const originalHand = before.players.find(p => p.id === id)!.hand
  expect(game.discardPile).toEqual(originalHand.slice(0, 5))
  expect(game.drawPile).toEqual(before.drawPile.slice(0, -5))
  expect(phoneView(game, id).hand).toEqual([...before.drawPile.slice(-5).reverse(), originalHand[5]])
  expect(game.players.filter(p => p.id !== id)).toEqual(before.players.filter(p => p.id !== id))
  const after = structuredClone(game)
  expect(confirmDiscard(game, merchants.at(-1)!, keep)).toEqual({ changed: false })
  expect(confirmDiscard(game, id, choice)).toEqual({ changed: false })
  expect(confirmDiscard(game, id, keep)).toHaveProperty('error')
  expect(game).toEqual(after)
  verifyGame(game)
})

it('deals by seat and hand slot even when the players confirm and tap in reverse order', () => {
  const { game } = start(6)
  const officials = game.schedule[0].assignments.map(a => a.magistrate)
  const merchants = game.players.filter(p => !officials.includes(p.id))
  const top = game.drawPile.slice(-8).reverse()
  const hands = merchants.map(p => [...p.hand])
  for (const p of [...merchants].reverse()) {
    expect(confirmDiscard(game, p.id, {
      gameId: game.id, round: 1, cardIds: [p.hand[4].id, p.hand[1].id],
    })).toEqual({ changed: true })
  }
  expect(game.discardPile).toEqual(hands.flatMap(h => [h[1], h[4]]))
  for (const [i, { hand }] of merchants.entries()) {
    const h = hands[i]
    expect(hand).toEqual([h[0], top[2 * i], h[2], h[3], top[2 * i + 1], h[5]])
  }
  verifyGame(game)
})

it('leaves hands and piles untouched when all merchants keep all', () => {
  const { game } = start(3)
  const before = structuredClone(activeCards(game))
  for (const id of game.schedule[0].assignments[0].merchants) {
    expect(confirmDiscard(game, id, { gameId: game.id, round: 1, cardIds: [] })).toEqual({ changed: true })
  }
  expect(activeCards(game)).toEqual(before)
  expect(game.discardPile).toEqual([])
  expect(game.pendingRedraws.size).toBe(0)
  expect(game.phase).toBe('Declaration')
})

it.each([0, 1, 4])('recycles with %i draws left and preserves the report and packing rights', remaining => {
  const { game } = start(3)
  const { magistrate } = game.schedule[0].assignments[0]
  const official = game.players.find(p => p.id === magistrate)!
  const [first, second] = game.players.filter(p => p !== official)
  // Simulate older rounds with one previous discard and most stock already stored.
  game.discardPile.push(game.drawPile.shift()!)
  official.warehouse.faceUp.push(...game.drawPile.splice(0, game.drawPile.length - remaining))
  const top = [...game.drawPile].reverse()
  const discarded = first.hand.slice(0, 4)
  const base = { gameId: game.id, round: 1 }
  const choice = { ...base, cardIds: discarded.map(c => c.id) }
  confirmDiscard(game, second.id, { ...base, cardIds: [] })
  confirmDiscard(game, first.id, choice)
  expect(first.hand.slice(0, remaining)).toEqual(top)
  expect(game.drawPile).toHaveLength(remaining + 1)
  expect(game.discardPile).toEqual([])
  expect(phoneView(game, magistrate).discardReport).toEqual([
    { playerId: first.id, goods: discarded.map(c => c.good) }, { playerId: second.id, goods: [] },
  ])
  expect(phoneView(game, first.id).ownDiscard?.map(d => d.good)).toEqual(discarded.map(c => c.good))
  expect(phoneView(game, second.id).ownDiscard).toEqual([])
  if (remaining < 4) expect(first.hand.some(c => choice.cardIds.includes(c.id))).toBe(true)
  expect(redrawLanded(game, first.id, base)).toBe(true)
  expect(game.phase).toBe('Declaration')
  expect(confirmDiscard(game, first.id, choice)).toEqual({ changed: false })
  expect(advanceDeclarations(game, first.id, {
    ...base, type: 'declare', cardIds: first.hand.map(c => c.id), good: 'tea',
  })).toEqual({ changed: true })
  verifyGame(game)
})

it.each(tableSizes)('automatically opens declarations and reveals only completed claims at %i seats', capacity => {
  const { game } = start(capacity)
  const officials = game.schedule[0].assignments.map(a => a.magistrate)
  const merchants = game.players.filter(p => !officials.includes(p.id))
  const [first, second] = merchants
  const base = { gameId: game.id, round: game.round }
  const declare = { ...base, type: 'declare' as const, good: 'silk' as const,
    cardIds: first.hand.slice(1, 4).map(c => c.id) }
  const discarded = first.hand[0].id
  expect(advanceDeclarations(game, first.id, declare)).toHaveProperty('error')
  for (const p of merchants) {
    confirmDiscard(game, p.id, { ...base, cardIds: p === first ? [discarded] : [] })
  }
  const original = structuredClone(activeCards(game))
  for (const id of officials) {
    expect(phoneView(game, id).redrawing).toBe(true)
    expect(redrawLanded(game, id, base)).toBe(false)
  }
  expect(game.phase).toBe('Discard')
  expect(advanceDeclarations(game, first.id, declare)).toHaveProperty('error')
  expect(redrawLanded(game, second.id, base)).toBe(false)
  expect(redrawLanded(game, first.id, { ...base, round: 2 })).toBe(false)
  expect(redrawLanded(game, first.id, { ...base, gameId: 'stale' })).toBe(false)
  expect(redrawLanded(game, first.id, base)).toBe(true)
  expect(advanceDeclarations(game, first.id, { ...declare, round: 2 })).toHaveProperty('error')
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
    expect(game.phase).toBe('Declaration')
    expect(advanceDeclarations(game, p.id, { ...declare, good: 'tea', cardIds: p.hand.map(c => c.id) })).toEqual({ changed: true })
  }
  for (const p of game.players) {
    const phone = phoneView(game, p.id)
    expect(phone.phase).toBe('Inspection')
    if (officials.includes(p.id)) {
      expect(phone.claims).toEqual(merchants.map(m => ({
        playerId: m.id, count: m === first ? 3 : 6, good: m === first ? 'silk' : 'tea', complete: false,
      })))
    } else {
      expect(phone.claims).toBeUndefined()
      expect(phone.inspection).toEqual({ state: 'available' })
    }
    if (p !== first) expect(JSON.stringify(phone)).not.toContain(declare.cardIds[0])
    if (!officials.includes(p.id)) expect(phone.discardReport).toBeUndefined()
  }
  expect(advanceDeclarations(game, first.id, declare)).toEqual({ changed: false })
  expect(activeCards(game)).toEqual(original)
})

it('releases a suspended phone after three seconds without dealing again', () => {
  vi.useFakeTimers()
  try {
    const { game } = start(3)
    const { merchants, magistrate } = game.schedule[0].assignments[0]
    const base = { gameId: game.id, round: 1 }
    for (const id of merchants) {
      confirmDiscard(game, id, { ...base, cardIds: [phoneView(game, id).hand[1].id] })
    }
    const cards = structuredClone(activeCards(game))
    const notify = vi.fn()
    watchRedraws(game, notify)
    expect(redrawLanded(game, merchants[0], base)).toBe(false)
    expect(redrawLanded(game, merchants[0], base)).toBe(false)
    vi.advanceTimersByTime(2999)
    expect(phoneView(game, magistrate).redrawing).toBe(true)
    vi.advanceTimersByTime(1)
    expect(notify).toHaveBeenCalledOnce()
    expect(game.phase).toBe('Declaration')
    expect(phoneView(game, magistrate).redrawing).toBe(false)
    expect(redrawLanded(game, merchants[1], base)).toBe(false)
    expect(activeCards(game)).toEqual(cards)
  } finally {
    vi.useRealTimers()
  }
})

it.each(tableSizes)('binds irreversible decisions to the assigned inspector and crate at %i seats', capacity => {
  const { game } = start(capacity)
  const [first, second] = game.schedule[0].assignments
  const [merchantId, peer] = first.merchants
  const base = { gameId: game.id, round: game.round }
  const choice = { ...base, type: 'decide', inspectorId: first.magistrate, merchantId, decision: 'inspect' } as const
  const merchants = game.schedule[0].assignments.flatMap(a => a.merchants)
  expect(decideInspection(game, merchantId, choice)).toHaveProperty('error')
  for (const id of merchants) confirmDiscard(game, id, { ...base, cardIds: [] })
  for (const id of merchants) {
    expect(decideInspection(game, merchantId, choice)).toHaveProperty('error')
    const cardIds = [phoneView(game, id).hand[0].id]
    advanceDeclarations(game, id, { ...base, type: 'declare', good: 'tea', cardIds })
  }
  expect(game.phase).toBe('Inspection')
  const before = structuredClone(game)
  for (const bad of [
    { ...choice, round: 2 }, { ...choice, gameId: 'old' }, { ...choice, merchantId: peer },
    { ...choice, inspectorId: second?.magistrate ?? peer },
    { ...choice, decision: 'invalid' as never }, { ...choice, type: 'declare' as never },
  ]) {
    expect(decideInspection(game, merchantId, bad)).toHaveProperty('error')
  }
  for (const id of [peer, first.magistrate, 'unknown']) {
    expect(decideInspection(game, id, choice)).toHaveProperty('error')
  }
  expect(decideInspection(game, first.magistrate, { ...choice, merchantId: first.magistrate })).toHaveProperty('error')
  expect(game).toEqual(before)
  expect(decideInspection(game, merchantId, choice)).toEqual({ changed: true })
  const locked = structuredClone(game)
  expect(confirmReturn(game, merchantId, { ...choice, type: 'return' })).toHaveProperty('error')
  expect(decideInspection(game, merchantId, choice)).toEqual({ changed: false })
  expect(decideInspection(game, merchantId, { ...choice, decision: 'bribe' })).toHaveProperty('error')
  expect(decideInspection(game, peer, { ...choice, merchantId: peer })).toHaveProperty('error')
  expect(game).toEqual(locked)
  expect(phoneView(game, merchantId).inspection).toMatchObject({
    state: 'revealed', cards: [phoneView(before, merchantId).hand[0].good],
  })
  expect(phoneView(game, peer).inspection).toEqual({ state: 'busy' })
  expect(phoneView(game, first.magistrate).inspection).toBeUndefined()
  expect({ ...game, inspections: locked.inspections }).toEqual(locked)
  if (second) {
    const [other, sibling] = second.merchants
    expect(phoneView(game, other).inspection).toEqual({ state: 'available' })
    expect(decideInspection(game, other, {
      ...choice, inspectorId: second.magistrate, merchantId: other, decision: 'bribe',
    })).toEqual({ changed: true })
    expect(phoneView(game, sibling).inspection).toEqual({ state: 'busy' })
  }
  expect(game.inspections.size).toBe(second ? 2 : 1)
  verifyGame(game)
})

it.each([1, 2, 3, 4, 5, 6])('reveals only the %i locked cards on the inspected merchant’s phone', count => {
  const { game } = start(6)
  const [first, second] = game.schedule[0].assignments
  const [merchantId, peer] = first.merchants
  const base = { gameId: game.id, round: game.round }
  const merchants = [...first.merchants, ...second.merchants]
  for (const id of merchants) confirmDiscard(game, id, { ...base, cardIds: [] })
  const hand = phoneView(game, merchantId).hand
  const cargo = hand.slice(-count)
  for (const id of merchants) {
    const cardIds = id === merchantId ? cargo.map(c => c.id).reverse() : [phoneView(game, id).hand[0].id]
    expect(advanceDeclarations(game, id, { ...base, type: 'declare', good: 'tea', cardIds })).toEqual({ changed: true })
  }
  const before = structuredClone(game)
  const request = { ...base, merchantId, inspectorId: first.magistrate, type: 'decide', decision: 'inspect' } as const
  expect(decideInspection(game, merchantId, request)).toEqual({ changed: true })
  const reveal = phoneView(game, merchantId).inspection
  // The server stores the declaration in hand order irrespective of tap order.
  const admitted = cargo.filter(c => c.good === 'tea')
  const confiscated = cargo.filter(c => c.good !== 'tea')
  const expected = structuredClone(reveal)
  expect(reveal).toMatchObject({
    state: 'revealed', cards: cargo.map(c => c.good),
    result: { admitted: admitted.map(c => c.good), confiscated: confiscated.map(c => c.good) },
  })
  if (reveal?.state === 'revealed') {
    reveal.cards.pop()
    reveal.result.admitted.pop()
    reveal.result.confiscated.pop()
  }
  expect(decideInspection(game, merchantId, request)).toEqual({ changed: false })
  expect(phoneView(game, merchantId).inspection).toEqual(expected)
  const original = before.players.find(p => p.id === merchantId)!
  const packed = original.hand.splice(-count)
  original.warehouse.faceUp.push(...packed.filter(c => c.good === 'tea'))
  before.discardPile.push(...packed.filter(c => c.good !== 'tea'))
  // Other seats can see admitted goods in the ledger, never the verdict or confiscations.
  for (const { id } of game.players) {
    if (id === merchantId) continue
    const oldView = phoneView(before, id)
    if (id === peer) oldView.inspection = { state: 'busy' }
    expect(phoneView(game, id)).toEqual(oldView)
  }
  expect({ ...game, inspections: before.inspections }).toEqual(before)
  verifyGame(game)
})

it.each(tableSizes)('admits packed goods once and releases the inspector only on return at %i seats', capacity => {
  const { game } = start(capacity)
  const { assignments } = game.schedule[0]
  const [first, second] = assignments
  const [merchantId, peer] = first.merchants
  const player = game.players.find(p => p.id === merchantId)!
  const base = { gameId: game.id, round: game.round }
  const crate = { ...base, merchantId, inspectorId: first.magistrate }
  const pass = { ...crate, type: 'decide', decision: 'pass' } as const
  const handBack = { ...crate, type: 'return' } as const
  expect(confirmReturn(game, merchantId, handBack)).toHaveProperty('error')
  // Fix the physical cards, retaining one unpacked and two already warehoused.
  game.drawPile.push(...player.hand.splice(0))
  const take = (good: string) => {
    const i = game.drawPile.findIndex(c => c.good === good)
    expect(i).toBeGreaterThanOrEqual(0)
    return game.drawPile.splice(i, 1)[0]
  }
  const cargo = ['tea', 'silk', 'salt', 'tea', 'opium'].map(take)
  const kept = take('camphor')
  player.hand.push(...cargo, kept)
  const existing = [take('tea'), take('camphor')]
  player.warehouse.faceUp.push(...existing)
  const merchants = assignments.flatMap(a => a.merchants)
  for (const id of merchants) confirmDiscard(game, id, { ...base, cardIds: [] })
  for (const id of merchants) {
    const cardIds = id === merchantId ? cargo.map(c => c.id) : [phoneView(game, id).hand[0].id]
    advanceDeclarations(game, id, { ...base, type: 'declare', good: 'tea', cardIds })
  }
  expect(confirmReturn(game, merchantId, handBack)).toHaveProperty('error')
  expect(decideInspection(game, merchantId, pass)).toEqual({ changed: true })
  expect(player.hand).toEqual([kept])
  expect(player.warehouse.faceUp).toEqual([...existing, cargo[0], cargo[1], cargo[3]])
  expect(player.warehouse.faceDown).toEqual([cargo[2], cargo[4]])
  expect(game.discardPile).toEqual([])
  expect(phoneView(game, merchantId).inspection).toEqual({ state: 'returning' })
  expect(phoneView(game, peer).inspection).toEqual({ state: 'busy' })
  const checkOverview = (complete: boolean) => {
    for (const { magistrate } of assignments) {
      expect(phoneView(game, magistrate).claims?.find(c => c.playerId === merchantId))
        .toEqual({ playerId: merchantId, good: 'tea', count: 5, complete,
          ...(complete && { report: { action: 'pass', accepted: ['tea', 'silk', 'contraband', 'tea', 'contraband'] },
            net: { silver: 0, goods: [{ good: 'tea', count: 2 }, { good: 'silk', count: 1 }, { good: 'contraband', count: 2 }] } }) })
    }
  }
  checkOverview(false)
  const pending = structuredClone(game)
  expect(decideInspection(game, merchantId, pass)).toEqual({ changed: false })
  expect(confirmReturn(game, peer, handBack)).toHaveProperty('error')
  expect(confirmReturn(game, first.magistrate, handBack)).toHaveProperty('error')
  for (const bad of [{ round: 2 }, { gameId: 'stale' }, { merchantId: peer },
    { inspectorId: second?.magistrate ?? peer }, { type: 'decide' as never }]) {
    expect(confirmReturn(game, merchantId, { ...handBack, ...bad })).toHaveProperty('error')
  }
  expect(game).toEqual(pending)
  for (const { id } of game.players) {
    const stock = phoneView(game, id).warehouses.find(w => w.playerId === merchantId)!
    expect(stock.hiddenCount).toBe(2)
    expect(stock.ownHidden).toBeUndefined()
  }
  if (second) {
    const other = second.merchants[0]
    expect(decideInspection(game, other, { ...pass, merchantId: other, inspectorId: second.magistrate })).toEqual({ changed: true })
  }
  vi.useFakeTimers()
  try {
    expect(confirmReturn(game, merchantId, handBack)).toEqual({ changed: true })
    const returned = structuredClone(game)
    checkOverview(true)
    const owner = phoneView(game, merchantId)
    expect(owner.ownDeclaration).toBeUndefined()
    expect(owner.warehouses.find(w => w.playerId === merchantId)?.ownHidden).toEqual(['salt', 'opium'])
    expect(owner.inspection).toMatchObject({ state: 'returned', remaining: merchants.length - 1,
      officials: [], merchants: [{ report: { action: 'pass', accepted: ['tea', 'silk', 'contraband', 'tea', 'contraband'] },
        net: { silver: 0, goods: [{ good: 'tea', count: 2 }, { good: 'silk', count: 1 },
          { good: 'salt', count: 1 }, { good: 'opium', count: 1 }] } }] })
    for (const { id } of game.players.filter(p => p.id !== merchantId)) {
      const other = phoneView(game, id)
      expect(other.warehouses.find(w => w.playerId === merchantId)?.ownHidden).toBeUndefined()
      expect(other.inspection ?? {}).not.toHaveProperty('merchants')
    }
    expect(phoneView(game, peer).inspection).toEqual({ state: 'available' })
    if (second) expect(phoneView(game, second.merchants[1]).inspection).toEqual({ state: 'busy' })
    vi.advanceTimersByTime(60000)
    expect(confirmReturn(game, merchantId, handBack)).toEqual({ changed: false })
    expect(decideInspection(game, merchantId, pass)).toEqual({ changed: false })
    expect(phoneView(game, merchantId).inspection).toEqual(owner.inspection)
    expect(game).toEqual(returned)
    expect(decideInspection(game, peer, { ...pass, merchantId: peer })).toEqual({ changed: true })
    expect(confirmReturn(game, merchantId, handBack)).toEqual({ changed: false })
    expect(phoneView(game, peer).inspection).toEqual({ state: 'returning' })
    expect(game.players.every(p => p.silver === 50)).toBe(true)
    verifyGame(game)
  } finally {
    vi.useRealTimers()
  }
})

it.each(['fine', 'compensation'] as const)('protects the %s transfer and accepts the exact balance', kind => {
  const { game } = start(6)
  const [other, assigned] = game.schedule[0].assignments
  const [merchantId, sibling] = assigned.merchants
  const inspectorId = assigned.magistrate
  const merchant = game.players.find(p => p.id === merchantId)!
  const inspector = game.players.find(p => p.id === inspectorId)!
  const [payer, recipient] = kind === 'fine' ? [merchant, inspector] : [inspector, merchant]
  const amount = kind === 'fine' ? 4 : 2
  const round = { gameId: game.id, round: game.round }
  const next = { ...round, merchantId, inspectorId, type: 'settle' } as const
  const merchants = [...other.merchants, ...assigned.merchants]
  // Have the second official inspect one Salt or one Tea declared as Tea.
  const index = game.drawPile.findIndex(c => c.good === (kind === 'fine' ? 'salt' : 'tea'))
  merchant.hand[0] = game.drawPile.splice(index, 1, merchant.hand[0])[0]
  expect(settleInspection(game, merchantId, next)).toHaveProperty('error')
  for (const id of merchants) confirmDiscard(game, id, { ...round, cardIds: [] })
  for (const id of merchants) {
    const cardIds = [phoneView(game, id).hand[0].id]
    advanceDeclarations(game, id, { ...round, type: 'declare', good: 'tea', cardIds })
  }
  expect(settleInspection(game, merchantId, next)).toHaveProperty('error')
  for (const decision of ['pass', 'bribe'] as const) {
    const copy = structuredClone(game)
    decideInspection(copy, merchantId, { ...next, type: 'decide', decision })
    expect(settleInspection(copy, merchantId, next)).toHaveProperty('error')
  }
  decideInspection(game, merchantId, { ...next, type: 'decide', decision: 'inspect' })
  const locked = structuredClone(game)
  for (const bad of [{ gameId: 'old' }, { round: 2 }, { merchantId: sibling },
    { inspectorId: other.magistrate }, { type: 'decide' as never }]) {
    expect(settleInspection(game, merchantId, { ...next, ...bad })).toHaveProperty('error')
  }
  for (const seat of [sibling, inspectorId, 'unknown']) {
    expect(settleInspection(game, seat, next)).toHaveProperty('error')
  }
  expect(game).toEqual(locked)
  payer.silver = amount - 1
  recipient.silver = 100 - payer.silver
  const short = structuredClone(game)
  expect(settleInspection(short, merchantId, next)).toEqual({ changed: true })
  expect(phoneView(short, payer.id).inspection).toMatchObject({ state: 'payment', silver: amount - 1 })
  expect(confirmReturn(short, merchantId, { ...next, type: 'return' })).toHaveProperty('error')
  verifyGame(short)
  payer.silver++
  recipient.silver--
  // A phone cannot supply a different amount or payment direction.
  const forged = { ...next, amount: 99, kind: kind === 'fine' ? 'compensation' : 'fine' }
  expect(settleInspection(game, merchantId, forged)).toEqual({ changed: true })
  expect(payer.silver).toBe(0)
  expect(recipient.silver).toBe(100)
  expect(phoneView(game, sibling).inspection).toEqual({ state: 'busy' })
  expect(phoneView(game, other.merchants[0]).inspection).toEqual({ state: 'available' })
  expect(phoneView(game, inspectorId).claims?.find(c => c.playerId === merchantId)?.complete).toBe(false)
  expect(settleInspection(game, merchantId, next)).toEqual({ changed: false })
  expect(confirmReturn(game, merchantId, { ...next, type: 'return' })).toEqual({ changed: true })
  expect(phoneView(game, sibling).inspection).toEqual({ state: 'available' })
  expect(phoneView(game, inspectorId).claims?.find(c => c.playerId === merchantId)?.complete).toBe(true)
  const returned = structuredClone(game)
  expect(settleInspection(game, merchantId, next)).toEqual({ changed: false })
  expect(game).toEqual(returned)
  verifyGame(game)
})
