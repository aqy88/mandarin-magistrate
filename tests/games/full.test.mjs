import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createDeveloperRoom } from '../../server/developer.ts'
import { createRoomStore } from '../../server/rooms.ts'
import { playtestSeeds } from '../../src/playtest.ts'
import { verifyGame } from '../../server/game.ts'
import { advanceRound } from '../../server/advance.ts'
import { acknowledgeNotice } from '../../server/supply.ts'
import { confirmDiscard, redrawLanded } from '../../server/discard.ts'
import { advanceDeclarations } from '../../server/declaration.ts'
import { decideInspection, confirmPayment, confirmReturn, settleInspection, settleBribe } from '../../server/inspection.ts'
import { phoneView } from '../../server/phone.ts'
import { legal, names, plan } from './plan.mjs'

const fixtures = [[3,'trade',9],[4,'trade',12],[5,'trade',15],[6,'trade',9],[5,'gunboats',9],[4,'debt',12]]
const face = c => c.good
const id = i => names[i]
const changed = result => assert.deepEqual(result, { changed: true })
const repeated = result => assert.deepEqual(result, { changed: false })

function table(size, seeds) {
  let index = 0
  const store = createRoomStore(() => 'ABCDEF', () => id(index++), seeds)
  const { room } = store.create({ hostName: names[0], capacity: size })
  for (const name of names.slice(1, size)) store.join({ code: room.code, name })
  assert.ok(store.start(room).room)
  return { store, room }
}

function open(size, seeds) {
  const { store, room } = table(size, seeds)
  return store.gameFor(room)
}

function verifyViews(g, r, final) {
  assert.equal(g.drawPile.length, r.draw)
  assert.equal(g.discardPile.length, r.discard)
  assert.equal(g.extras.length, r.extras)
  assert.equal(g.gunboats, r.gunboats)
  assert.equal(g.discardHistory.size, r.round)
  assert.equal(g.roundEnd, final ? 'finished' : 'next')
  for (const [seat, player] of g.players.entries()) {
    const view = phoneView(g, player.id)
    assert.equal(view.scores !== undefined, final)
    assert.equal(view.balances[seat].silver, r.end[seat].coins)
    assert.deepEqual(view.hand.map(face), r.end[seat].hand)
    assert.deepEqual(view.balances.map(p => p.silver), r.end.map(p => p.coins))
    assert.equal(view.claims !== undefined, !!view.merchantIds.length)
    assert.equal(view.discardReport !== undefined, !!view.merchantIds.length)
    const masked = good => legal(good) ? good : 'contraband'
    const entries = view.claims ?? view.inspection.merchants
    assert.equal(entries.length, r.moves.length)
    for (const m of r.moves) {
      const row = entries.find(c => c.playerId === id(m.seat))
      const report = { action: m.decision, accepted: m.admitted.map(masked) }
      if (m.decision !== 'pass') report.payment = { silver: m.silver,
        goods: m.seat === seat || m.inspector === seat ? m.payment : m.payment.map(masked) }
      if (m.decision === 'inspect') Object.assign(report, { confiscated: m.lost, forgiven: Math.max(0, m.remainder) })
      assert.deepEqual(row.report, report)
      const shown = seat === m.seat ? g => g : masked
      const delta = new Map()
      for (const card of m.admitted.map(shown)) delta.set(card, (delta.get(card) ?? 0) + 1)
      for (const card of (m.payment ?? []).map(shown)) delta.set(card, (delta.get(card) ?? 0) + (m.compensation ? 1 : -1))
      assert.deepEqual(row.net, { silver: m.silver ? (m.compensation ? m.silver : -m.silver) : 0,
        goods: [...delta].filter(([,n]) => n).map(([good, count]) => ({ good, count })) })
      if (!view.claims) assert.deepEqual(row.discards, m.discarded)
    }
    for (const [other, w] of view.warehouses.entries()) {
      const stock = r.end[other].stock
      const hidden = stock.filter(good => !legal(good))
      assert.equal(w.hiddenCount, final ? 0 : hidden.length)
      assert.deepEqual(w.faceUp.toSorted(), (final ? stock : stock.filter(legal)).toSorted())
      assert.deepEqual(w.ownHidden?.toSorted(), !final && other === seat ? hidden.toSorted() : undefined)
    }
    assert.ok(!('extras' in view || 'supplyState' in view || 'opening' in view || 'reviews' in view))
  }
  verifyGame(g)
}

function play(g, expected, reverse, checkpoint = game => game) {
  for (const r of expected.rounds) {
    const base = { gameId: g.id, round: r.round }
    const final = r === expected.rounds.at(-1)
    if (r.round > 1) {
      const prev = { gameId: g.id, round: r.round - 1 }
      for (const p of g.players.toReversed()) {
        assert.equal(phoneView(g, p.id).round, prev.round)
        changed(advanceRound(g, p.id, prev))
        g = checkpoint(g)
        repeated(advanceRound(g, p.id, prev))
      }
    }
    assert.equal(g.phase, 'Discard')
    assert.equal(g.round, r.round)
    assert.deepEqual(g.players.map(p => p.hand.map(face)), r.before)
    assert.deepEqual(g.schedule[r.round - 1].assignments.map(a => [a.magistrate, a.merchants]),
      r.officials.map(a => [id(a.official), a.merchants.map(id)]))
    const queue = reverse ? r.moves.toReversed() : r.moves
    for (const p of g.players) {
      assert.equal(!!phoneView(g, p.id).finalRound, final)
      assert.equal(!!phoneView(g, p.id).gunboatNotice, final)
    }
    if (final) for (const p of g.players) {
      assert.ok(phoneView(g, p.id).gunboatNotice)
      const notice = { gameId: g.id, type: 'notice' }
      changed(acknowledgeNotice(g, p.id, notice))
      g = checkpoint(g)
      repeated(acknowledgeNotice(g, p.id, notice))
      assert.ok(!phoneView(g, p.id).gunboatNotice)
    }
    for (const m of queue) {
      const p = g.players[m.seat]
      const discard = { ...base, cardIds: m.discard.map(i => p.hand[i].id) }
      changed(confirmDiscard(g, p.id, discard))
      g = checkpoint(g)
      repeated(confirmDiscard(g, p.id, discard))
    }
    for (const m of queue) {
      redrawLanded(g, id(m.seat), base)
      g = checkpoint(g)
    }
    assert.equal(g.phase, 'Declaration')
    assert.deepEqual(g.players.map(p => p.hand.map(face)), r.after)
    for (const m of queue) {
      const p = g.players[m.seat]
      assert.equal(phoneView(g, id(m.inspector)).claims, undefined)
      const claim = { ...base, type: 'declare', good: m.good, cardIds: m.slots.map(i => p.hand[i].id) }
      changed(advanceDeclarations(g, p.id, claim))
      g = checkpoint(g)
      repeated(advanceDeclarations(g, p.id, claim))
    }
    assert.equal(g.phase, 'Inspection')
    for (const a of r.officials) {
      const v = phoneView(g, id(a.official))
      assert.deepEqual(v.discardReport, r.moves.map(m => ({ playerId: id(m.seat), goods: m.discarded })))
      assert.deepEqual(v.claims, r.moves.map(m => ({ playerId: id(m.seat), count: m.packed.length, good: m.good, complete: false })))
    }
    for (const m of r.moves) {
      const merchant = id(m.seat)
      const crate = { ...base, merchantId: merchant, inspectorId: id(m.inspector) }
      const decide = { ...crate, type: 'decide', decision: m.decision }
      assert.equal(g.roundEnd, undefined)
      assert.equal(phoneView(g, merchant).inspection.state, 'available')
      changed(decideInspection(g, merchant, decide))
      g = checkpoint(g)
      repeated(decideInspection(g, merchant, decide))
      assert.ok(advanceRound(g, merchant, base).error)
      if (m.decision === 'bribe') {
        const bribe = { ...crate, type: 'bribe', goods: m.payment,
          noPayment: !m.silver && !m.payment.length, amount: m.silver ? String(m.silver) : '' }
        changed(settleBribe(g, merchant, bribe))
        g = checkpoint(g)
        repeated(settleBribe(g, merchant, bribe))
      } else {
        if (m.decision === 'inspect') {
          assert.deepEqual(phoneView(g, merchant).inspection.result, {
            kind: m.compensation ? 'compensation' : 'fine', amount: m.due, admitted: m.admitted, confiscated: m.lost,
          })
          const settle = { ...crate, type: 'settle' }
          changed(settleInspection(g, merchant, settle))
          g = checkpoint(g)
          repeated(settleInspection(g, merchant, settle))
          if (m.silver < m.due) {
            const payer = m.compensation ? id(m.inspector) : merchant
            const pay = { ...crate, type: 'pay', goods: m.payment }
            changed(confirmPayment(g, payer, pay))
            g = checkpoint(g)
            repeated(confirmPayment(g, payer, pay))
            if (!m.compensation) continue
          }
        }
        const back = { ...crate, type: 'return' }
        changed(confirmReturn(g, merchant, back))
        g = checkpoint(g)
        repeated(confirmReturn(g, merchant, back))
      }
      verifyGame(g)
    }
    verifyViews(g, r, final)
  }
  if (!g.gunboats) assert.ok(g.players.every(p => p.turnsServed === 3))
  assert.deepEqual(g.scores, expected.scores.map(({ seat, ...score }) => ({ ...score, playerId: id(seat) })))
  assert.ok(advanceRound(g, id(0), { gameId: g.id, round: g.round }).error)
  for (const r of expected.rounds) for (const m of r.moves) {
    assert.deepEqual(g.discardHistory.get(r.round).get(id(m.seat)).map(d => d.card.good), m.discarded)
  }
}

it.each(fixtures)('restores every action with %i seats (%s) through round %i', (size, variant) => {
  const fixture = plan(size, variant)
  const baseline = table(size, playtestSeeds)
  // Compare to uninterrupted play from the exact same opening, including card IDs.
  let store = createRoomStore()
  let room = store.restore(baseline.store.snapshot(baseline.room))
  const uninterrupted = baseline.store.gameFor(baseline.room)
  play(uninterrupted, fixture, false)
  const views = g => g.players.map(p => JSON.parse(JSON.stringify(phoneView(g, p.id))))
  play(store.gameFor(room), fixture, false, game => {
    const json = store.snapshot(room)
    store = createRoomStore()
    room = store.restore(json)
    const restored = store.gameFor(room)
    assert.equal(restored.id, game.id)
    assert.equal(restored.supplyState, game.supplyState)
    assert.deepEqual(restored.pendingRedraws, game.pendingRedraws)
    assert.deepEqual(restored.inspections, game.inspections)
    assert.deepEqual(restored.discardHistory, game.discardHistory)
    assert.deepEqual(restored.drawPile, game.drawPile)
    assert.deepEqual(restored.discardPile, game.discardPile)
    assert.deepEqual(restored.players, game.players)
    assert.deepEqual(views(restored), views(game))
    return restored
  })
  assert.deepEqual(store.gameFor(room).scores, uninterrupted.scores)
}, 30000)

it.each(fixtures)('replays %i seats (%s) to round %i in both submission orders', (size, variant, length) => {
  const fixture = plan(size, variant)
  assert.equal(fixture.rounds.length, length)
  assert.equal(fixture.rounds.at(-1).gunboats, variant === 'gunboats')
  const moves = fixture.rounds.flatMap(r => r.moves)
  if (variant === 'trade') {
    // Pin the published scripts even if both the reference and engine change.
    const winners = { 3: [0,183], 4: [3,244], 5: [0,194], 6: [2,215] }
    assert.deepEqual([fixture.scores[0].seat, fixture.scores[0].total], winners[size])
    assert.deepEqual(new Set(moves.map(m => m.discard.length)), new Set([0,1,2,3,4,5]))
    assert.deepEqual(new Set(moves.map(m => m.slots.length)), new Set([1,2,3,4,5,6]))
    assert.ok(moves.some(m => m.decision === 'pass'))
    assert.ok(moves.some(m => m.compensation))
    assert.ok(moves.some(m => m.lost.length))
    const bribes = moves.filter(m => m.decision === 'bribe')
    assert.deepEqual(new Set(bribes.map(m => Number(!!m.silver) + 2 * Number(!!m.payment.length))),
      new Set([0,1,2,3])) // waived, coins, goods, mixed
  } else if (variant === 'debt') {
    assert.ok(fixture.rounds[0].moves.some(m => m.decision === 'bribe' && m.silver === 50))
    assert.ok(fixture.rounds[1].moves.some(m => m.due === 10 && m.remainder === 5))
  } else {
    assert.equal(fixture.rounds[7].draw, 6)
    assert.equal(fixture.rounds[7].extras, 0)
    assert.equal(fixture.rounds[8].extras, 20)
  }
  const first = open(size, playtestSeeds)
  const second = open(size, playtestSeeds)
  assert.notEqual(first.id, second.id)
  assert.notEqual(first.players[0].hand[0].id, second.players[0].hand[0].id)
  play(first, fixture, false)
  play(second, fixture, true)
})

it.each([3,4,5,6])('isolates the %i-seat full game and matches the same live playtest deal', size => {
  const control = createDeveloperRoom()
  control({ type: 'reset', capacity: size })
  const expected = plan(size).rounds[0]
  control({ type: 'view', seat: 1 })
  assert.ok(control({ type: 'fullGame' }).error)
  control({ type: 'view', seat: 0 })
  const view = control({ type: 'fullGame' })
  assert.equal(view.scheduleSeed, 1840 + size)
  assert.ok(control({ type: 'sampleWarehouses' }).error)
  for (let seat = 0; seat < size; seat++) {
    assert.deepEqual(control({ type: 'view', seat }).phone.hand.map(face), expected.before[seat])
  }
  assert.equal(open(size).supplyState, undefined)
})

it('rejects incomplete, invalid and premature advance requests on a fresh table', () => {
  const game = open(3, playtestSeeds)
  for (const round of [undefined, null, 0, -1, 0.5, '1', 1, 2]) {
    assert.ok(advanceRound(game, names[0], { gameId: game.id, round }).error)
  }
  assert.equal(game.round, 1)
  assert.equal(game.reviews.size, 0)
})

if (process.env.MM_STRESS) {
  it.each([3,4,5,6])('checks 250 additional seeds for %i seats', size => {
    for (let seed = 1; seed <= 250; seed++) {
      const variant = seed % 5 === 0 ? 'gunboats' : seed % 3 === 0 ? 'debt' : 'trade'
      const fixture = plan(size, variant, seed)
      try {
        play(open(size, () => ({ scheduleSeed: seed, deckSeed: seed + 10000 })), fixture, seed % 2 === 0)
      } catch (error) {
        throw new Error('Failed at seed ' + seed + ' / ' + variant, { cause: error })
      }
    }
  }, 120000)
}
