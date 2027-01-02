import { goods, type GoodId } from '../src/goods.ts'
import type { ActionReport, NetChange, ReportGood, ReturnedReport } from '../src/phone'
import type { Game } from './game'
import type { Inspection } from './inspection'

const hidden = new Set<GoodId>(goods.filter(g => g.category === 'contraband').map(g => g.id))
const publicGood = (good: GoodId): ReportGood => hidden.has(good) ? 'contraband' : good
const admitted = (record: Inspection) => record.decision === 'inspect' ? record.result.admitted : record.cards

// Hidden shipments stay anonymous, even to the inspector. Both parties know
// which cards they actually exchanged. Never send a packed card ID.
export function actionReport(record: Inspection, viewer: 'merchant' | 'inspector' | 'other'): ActionReport {
  const accepted = admitted(record).map(publicGood)
  if (record.decision === 'pass') return { accepted, action: 'pass' }
  const payment = {
    silver: record.transfer?.silver ?? 0,
    goods: (record.transfer?.goods ?? []).map(g => viewer === 'other' ? publicGood(g) : g),
  }
  if (record.decision === 'bribe') return { accepted, action: 'bribe', payment }
  const { confiscated, amount } = record.result
  const goodsValue = record.payment?.state === 'paid' ? record.payment.goodsValue : 0
  return { accepted, action: 'inspect', confiscated: [...confiscated], payment,
    forgiven: Math.max(0, amount - payment.silver - goodsValue) }
}

// Count only this round's admissions and actual transfers. A newly admitted
// card used for a payment cancels out. Merge hidden types before counting.
export function netChange(records: Inspection[], perspective: 'self' | 'other' | 'official', showOwnTransfers = false): NetChange {
  const counts = new Map<ReportGood, number>()
  function add(card: GoodId, sign: number) {
    const good = perspective === 'self' || showOwnTransfers ? card : publicGood(card)
    counts.set(good, (counts.get(good) ?? 0) + sign)
  }
  let silver = 0
  const official = perspective === 'official'
  for (const record of records) {
    if (!official) admitted(record).forEach(g => add(g, 1))
    const transfer = record.transfer
    if (!transfer) continue
    const receivedByOfficial = transfer.direction === 'received'
    const sign = receivedByOfficial === official ? 1 : -1
    silver += sign * transfer.silver
    transfer.goods.forEach(g => add(g, sign))
  }
  return { silver, goods: Array.from(counts, ([good, count]) => ({ good, count })).filter(g => g.count) }
}

export function returnedReport(game: Game, viewer: string): ReturnedReport {
  const merchants: ReturnedReport['merchants'] = []
  const { assignments } = game.schedule[game.round - 1]
  let remaining = game.declarations.size
  for (const [id, record] of game.inspections) {
    if (record.returnedAt === undefined) continue
    remaining--
    // Until the last handoff only the merchant's own receipt is available.
    if (!game.roundEnd && id !== viewer) continue
    const claim = game.declarations.get(id)!
    const owner = viewer === id
    const row = { playerId: id, count: claim.cardIds.length, good: claim.good,
      discards: game.discardChoices.get(id)!.map(({ card }) => card.good),
      report: actionReport(record, owner ? 'merchant' : 'other'),
      net: netChange([record], owner ? 'self' : 'other') }
    if (owner) merchants.unshift(row)
    else merchants.push(row)
  }
  const officials = game.roundEnd ? assignments.map(a => ({
    playerId: a.magistrate, role: a.role,
    net: netChange(a.merchants.map(id => game.inspections.get(id)!), 'official'),
  })) : []
  return { state: 'returned', remaining, merchants, officials }
}
