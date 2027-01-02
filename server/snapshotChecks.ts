import { isDeepStrictEqual as equal } from 'node:util'
import { copiesFor, goods } from '../src/goods.ts'
import { verifyGame, type Game } from './game.ts'
import { inspectionVerdict, readyForReturn, type Inspection } from './inspection.ts'
import { scheduleForOrder } from './schedule.ts'
import { isFinalRound } from './supply.ts'

function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error('Invalid snapshot ' + field)
}

function checkSchedule(g: Game) {
  const { capacity, playerIds } = g.roster
  const cycle = capacity === 6 ? 3 : capacity
  const order = g.schedule.slice(0, cycle).flatMap(r => r.assignments.map(a => a.magistrate))
  check(order.length === capacity && equal(new Set(order), new Set(playerIds)), 'rotation')
  check(g.round <= g.schedule.length && equal(g.schedule, scheduleForOrder(order)), 'assignments')
  const completed = g.round - (g.roundEnd ? 0 : 1)
  const officials = g.schedule.slice(0, completed).flatMap(r => r.assignments.map(a => a.magistrate))
  for (const p of g.players) {
    check(p.turnsServed === officials.filter(id => p.id === id).length, 'turn count')
  }
  check(g.discardHistory.size === completed, 'history length')
  for (let round = 1; round <= completed; round++) {
    const merchants = g.schedule[round - 1].assignments.flatMap(a => a.merchants)
    const history = g.discardHistory.get(round)
    check(history && equal(new Set(history.keys()), new Set(merchants)), 'discard history')
  }
}

function checkSettlement(g: Game, id: string, record: Inspection) {
  const { transfer, inspectorId } = record
  const returned = record.returnedAt !== undefined
  if (record.decision === 'bribe') {
    check(returned ? !record.disclosure : !transfer, 'bribe')
    check(!transfer || transfer.direction === 'received', 'bribe direction')
    return
  }
  check(!returned || readyForReturn(record), 'return')
  if (record.decision === 'pass' || !record.payment) {
    check(!transfer, 'premature transfer')
    return
  }
  const { payment, result } = record
  const fine = result.kind === 'fine'
  check(payment.payerId === (fine ? id : inspectorId) && payment.silver <= result.amount, 'payer')
  if (payment.state === 'pending') {
    check(payment.silver < result.amount && !transfer &&
      g.players.find(p => p.id === payment.payerId)?.silver === 0, 'debt')
    return
  }
  const value = transfer?.goods.reduce((sum, good) => sum + goods.find(g => g.id === good)!.value, 0) ?? 0
  check((!transfer || transfer.direction === (fine ? 'received' : 'paid')) &&
    (transfer?.silver ?? 0) === payment.silver && value === payment.goodsValue, 'payment')
}

function checkRound(g: Game) {
  const { assignments } = g.schedule[g.round - 1]
  const merchants = assignments.flatMap(a => a.merchants)
  const exchanged = g.discardChoices.size === merchants.length
  check([...g.discardChoices.keys()].every(id => merchants.includes(id)), 'discard seat')
  for (const choices of new Set([...g.discardHistory.values(), g.discardChoices])) {
    for (const batch of choices.values()) {
      check(new Set(batch.map(d => d.card.id)).size === batch.length &&
        new Set(batch.map(d => d.slot)).size === batch.length, 'discard batch')
    }
  }
  if (!exchanged) {
    for (const p of g.players) {
      check(g.discardChoices.get(p.id)?.every(d => p.hand[d.slot] === d.card) ?? true, 'discard slot')
    }
  }
  check([...g.pendingRedraws].every(id => exchanged && g.discardChoices.get(id)?.length), 'redraw')
  const discarding = !exchanged || g.pendingRedraws.size > 0
  const phase = discarding ? 'Discard' : g.declarations.size === merchants.length ? 'Inspection' : 'Declaration'
  check(g.phase === phase && (!discarding || !g.declarations.size) &&
    (!g.inspections.size || phase === 'Inspection'), 'phase')
  const claimed = new Set<string>()
  const cards = new Map([...g.opening.deck, ...g.extras].map(c => [c.id, c]))
  for (const [id, claim] of g.declarations) {
    check(merchants.includes(id) && goods.some(good => good.id === claim.good &&
      good.category === 'legal' && copiesFor(good, g.roster.capacity)), 'declaration')
    const owner = g.players.find(p => p.id === id)!
    const packed = claim.cardIds.map(cardId => {
      const card = cards.get(cardId)
      check(card && !claimed.has(cardId), 'crate card')
      claimed.add(cardId)
      return card
    })
    const record = g.inspections.get(id)
    if (!record) {
      check(packed.every(c => owner.hand.includes(c)), 'locked crate')
      continue
    }
    check(assignments.some(a => a.magistrate === record.inspectorId && a.merchants.includes(id)) &&
      equal(record.cards, packed.map(c => c.good)), 'inspection')
    if (record.decision === 'inspect') {
      const verdict = inspectionVerdict(packed, claim.good)
      check(equal(record.result, verdict.result) && verdict.confiscated.every(c => g.discardPile.includes(c)), 'verdict')
    }
    checkSettlement(g, id, record)
  }
  check([...g.inspections.keys()].every(id => g.declarations.has(id)), 'unknown inspection')
  const pending = [...g.inspections.values()].filter(r => r.returnedAt === undefined)
  check(new Set(pending.map(r => r.inspectorId)).size === pending.length, 'busy inspector')
  const complete = g.inspections.size === merchants.length && !pending.length
  const end = isFinalRound(g) ? 'finished' : 'next'
  check(g.roundEnd === (complete ? end : undefined), 'round end')
  for (const p of g.players) {
    check(p.hand.length === 6 - (g.inspections.get(p.id)?.cards.length ?? 0), 'hand size')
  }
}

export function checkSnapshotGame(g: Game) {
  verifyGame(g)
  const { capacity, playerIds } = g.roster
  check(g.players.length === capacity && equal(g.players.map(p => p.id), playerIds), 'player order')
  for (const good of goods) {
    check(g.opening.deck.filter(c => c.good === good.id).length === copiesFor(good, capacity), 'deck')
  }
  const legal = new Set<string>(goods.filter(good => good.category === 'legal').map(good => good.id))
  for (const { warehouse } of g.players) {
    check(warehouse.faceUp.every(c => legal.has(c.good)) &&
      warehouse.faceDown.every(c => !legal.has(c.good)), 'warehouse visibility')
  }
  check(g.gunboats ? !g.drawPile.length : !g.extras.length && g.drawPile.length > 0, 'supply')
  check([...g.noticeSeen].every(id => isFinalRound(g) && playerIds.includes(id)), 'notice')
  checkSchedule(g)
  checkRound(g)
  // phoneView returns saved reviews directly. Never attach another seat's view
  // or a private warehouse to the wrong player, even after a partial advance.
  for (const [id, view] of g.reviews) {
    check(id === view.playerId && playerIds.includes(id) && view.gameId === g.id &&
      view.round < g.round && view.totalRounds === g.schedule.length, 'review owner')
    const assignment = g.schedule[view.round - 1].assignments.find(a => a.magistrate === id)
    check(assignment ? view.claims && view.discardReport && !view.inspection :
      view.inspection?.state === 'returned' && view.inspection.merchants[0]?.playerId === id && !view.claims && !view.discardReport, 'review role')
    check(equal(view.warehouses.map(w => w.playerId), playerIds) &&
      view.warehouses.every(w => w.playerId === id
        ? w.ownHidden?.length === w.hiddenCount : w.ownHidden === undefined), 'review warehouse')
  }
}
