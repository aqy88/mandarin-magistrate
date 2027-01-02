import { goods, type GoodId } from '../src/goods.ts'
import { markReturned } from './rounds.ts'
import { quoteBribe } from '../src/bribe.ts'
import { quotePayment } from '../src/payment.ts'
import { decisions, type WarehouseRequest, type BribeRequest, type PaymentRequest, type InspectionRequest, type InspectionResult, type ReturnRequest, type SettlementRequest } from '../src/phone.ts'
import type { Card } from './deck'
import type { Game } from './game'

type InspectionTransfer = {
  direction: 'received' | 'paid'
  silver: number
  goods: GoodId[]
}

type Payment =
  | { state: 'pending'; silver: number; payerId: string }
  | { state: 'paid'; silver: number; payerId: string; goodsValue: number }

// Keyed by the merchant's seat for this round. A decision alone never returns a crate.
export type Inspection = {
  inspectorId: string
  cards: readonly GoodId[]
  returnedAt?: number
  transfer?: InspectionTransfer
} & (
  | { decision: 'inspect'; result: InspectionResult; payment?: Payment }
  | { decision: 'pass' }
  | { decision: 'bribe'; disclosure?: { version: number; open: boolean } }
)

export function inspectorBusy(game: Game, inspectorId: string) {
  return Array.from(game.inspections.values()).some(record =>
    record.inspectorId === inspectorId && record.returnedAt === undefined)
}

function validateCrate(game: Game, seatId: string, request: WarehouseRequest | InspectionRequest | BribeRequest | SettlementRequest | PaymentRequest | ReturnRequest) {
  if (request?.gameId !== game.id || request.round !== game.round) {
    return { error: 'This decision belongs to a different round.' }
  }
  if (game.phase !== 'Inspection') return { error: 'Inspections are closed.' }
  // The official operates the merchant's phone. Both IDs in the request are
  // assertions about the displayed crate, never authority to act for another seat.
  if (request.merchantId !== seatId || !game.declarations.has(seatId)) {
    return { error: 'Use the phone of the merchant who declared this crate.' }
  }
  const assignment = game.schedule[game.round - 1].assignments.find(a => a.merchants.includes(seatId))
  if (!assignment || assignment.magistrate !== request.inspectorId) {
    return { error: 'This inspector is not assigned to your crate.' }
  }
  return { inspectorId: assignment.magistrate }
}

export function inspectionVerdict(packed: Card[], declared: GoodId) {
  const admitted = packed.filter(c => c.good === declared)
  const confiscated = packed.filter(c => c.good !== declared)
  const caught = confiscated.length > 0
  const chargeable = caught ? confiscated : admitted
  const result: InspectionResult = {
    kind: caught ? 'fine' : 'compensation',
    amount: chargeable.reduce((sum, card) => sum + goods.find(g => g.id === card.good)!.penalty, 0),
    admitted: admitted.map(c => c.good),
    confiscated: confiscated.map(c => c.good),
  }
  return { admitted, confiscated, result }
}

export function decideInspection(game: Game, seatId: string, request: InspectionRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const { inspectorId } = assignment
  if (request.type !== 'decide' || !decisions.includes(request.decision)) {
    return { error: 'Choose a valid inspection decision.' }
  }
  const prior = game.inspections.get(seatId)
  if (prior) {
    if (prior.decision === request.decision && prior.inspectorId === inspectorId) return { changed: false }
    return { error: 'The decision for this crate is already final.' }
  }
  // Keep the check and write synchronous. Both sockets use the same in-memory game.
  if (inspectorBusy(game, inspectorId)) return { error: 'Your inspector is handling another crate.' }
  const player = game.players.find(p => p.id === seatId)!
  const { cardIds, good: declared } = game.declarations.get(seatId)!
  const packed = cardIds.map(id => player.hand.find(c => c.id === id)).filter(c => c !== undefined)
  if (!packed.length || new Set(packed).size !== cardIds.length) {
    return { error: 'The packed cards do not match the locked crate.' }
  }
  if (request.decision === 'inspect') {
    const { admitted, confiscated, result } = inspectionVerdict(packed, declared)
    // Commit the card moves and verdict together. Reconnects only read this record.
    admitCrate(player, packed, admitted)
    game.discardPile.push(...confiscated)
    game.inspections.set(seatId, { inspectorId, decision: 'inspect', cards: packed.map(c => c.good), result })
  } else {
    // An accepted bribe admits the entire crate before the merchant picks goods.
    admitCrate(player, packed)
    game.inspections.set(seatId, { inspectorId, decision: request.decision, cards: packed.map(c => c.good) })
  }
  return { changed: true }
}

// Packing reserves cards in the hand. Admission moves the actual cards, leaving
// the original declaration as a read-only record for the overview and retries.
function admitCrate(player: Game['players'][number], packed: Card[], admitted = packed) {
  player.hand = player.hand.filter(card => !packed.includes(card))
  deposit(player, admitted)
}

function deposit(player: Game['players'][number], admitted: Card[]) {
  for (const card of admitted) {
    const good = goods.find(g => g.id === card.good)!
    const side = good.category === 'legal' ? 'faceUp' : 'faceDown'
    player.warehouse[side].push(card)
  }
}

// Next only identifies the crate. The locked verdict supplies both the amount
// and the direction. Settle synchronously before publishing either balance.
export function settleInspection(game: Game, seatId: string, request: SettlementRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const record = game.inspections.get(seatId)
  if (request.type !== 'settle' || record?.decision !== 'inspect' || record.inspectorId !== assignment.inspectorId) {
    return { error: 'There is no inspection result to settle.' }
  }
  if (record.payment) return { changed: false }

  const merchant = game.players.find(p => p.id === seatId)!
  const inspector = game.players.find(p => p.id === record.inspectorId)!
  const { kind, amount } = record.result
  const [payer, recipient] = kind === 'fine' ? [merchant, inspector] : [inspector, merchant]
  const silver = Math.min(amount, payer.silver)
  payer.silver -= silver
  recipient.silver += silver
  if (silver === amount) record.transfer = { direction: kind === 'fine' ? 'received' : 'paid', silver, goods: [] }
  record.payment = silver === amount
    ? { state: 'paid', silver, payerId: payer.id, goodsValue: 0 }
    : { state: 'pending', silver, payerId: payer.id }
  return { changed: true }
}

export function confirmPayment(game: Game, seatId: string, request: PaymentRequest) {
  // Validate the crate separately from the sender. A magistrate may be the debtor.
  const assignment = validateCrate(game, request?.merchantId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const record = game.inspections.get(request.merchantId)
  if (request.type !== 'pay' || record?.decision !== 'inspect' ||
      record.inspectorId !== assignment.inspectorId || record.payment?.payerId !== seatId) {
    return { error: 'Only the player who owes this payment can confirm it.' }
  }
  const payment = record.payment
  if (payment.state === 'paid') return { changed: false }

  const payer = game.players.find(p => p.id === seatId)!
  const recipientId = seatId === record.inspectorId ? request.merchantId : record.inspectorId
  const recipient = game.players.find(p => p.id === recipientId)!
  const stock = [...payer.warehouse.faceUp, ...payer.warehouse.faceDown]
  const quote = quotePayment(stock.map(c => c.good), request.goods, record.result.amount - payment.silver)
  if (!quote?.canPay) return { error: 'Choose legal goods first and cover the balance or surrender all goods.' }

  const moved = transferGoods(payer, recipient, stock, request.goods)
  record.payment = { ...payment, state: 'paid', goodsValue: quote.value }
  if (payment.silver || moved.length) {
    record.transfer = { direction: seatId === record.inspectorId ? 'paid' : 'received',
      silver: payment.silver, goods: moved.map(c => c.good) }
  }
  // A merchant confirming their own payment has already taken the phone back.
  if (seatId === request.merchantId) markReturned(game, record)
  return { changed: true }
}

// Both quotes validate every quantity before we move any cards. Stock is a
// working copy in warehouse order, including any goods just admitted.
function transferGoods(payer: Game['players'][number], recipient: Game['players'][number],
  stock: Card[], selected: GoodId[]) {
  const moved = selected.map(id => stock.splice(stock.findIndex(c => c.good === id), 1)[0])
  const { faceUp, faceDown } = payer.warehouse
  payer.warehouse.faceUp = faceUp.filter(c => !moved.includes(c))
  payer.warehouse.faceDown = faceDown.filter(c => !moved.includes(c))
  deposit(recipient, moved)
  return moved
}

// A share and its dismissal refer to one particular showing of one crate.
// A delayed tap cannot reopen a dismissed modal or close a newer one.
export function inspectWarehouse(game: Game, seatId: string, request: WarehouseRequest) {
  if (request?.type !== 'warehouse' || !['share', 'close'].includes(request.action)) {
    return { error: 'Invalid warehouse action.' }
  }
  const assignment = validateCrate(game, request.merchantId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const sharing = request.action === 'share'
  const record = game.inspections.get(request.merchantId)
  if (seatId !== (sharing ? request.merchantId : assignment.inspectorId) ||
      record?.decision !== 'bribe' || record.inspectorId !== assignment.inspectorId || record.returnedAt !== undefined) {
    return { error: 'This warehouse inspection is unavailable.' }
  }
  const version = record.disclosure?.version ?? 0
  if (request.version !== version || !!record.disclosure?.open === sharing) return { changed: false }
  record.disclosure = { version: sharing ? version + 1 : version, open: sharing }
  return { changed: true }
}

export function settleBribe(game: Game, seatId: string, request: BribeRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const record = game.inspections.get(seatId)
  if (request.type !== 'bribe' || record?.decision !== 'bribe' || record.inspectorId !== assignment.inspectorId) {
    return { error: 'There is no accepted bribe for this crate.' }
  }
  if (record.returnedAt !== undefined) return { changed: false }

  const payer = game.players.find(p => p.id === seatId)!
  const recipient = game.players.find(p => p.id === record.inspectorId)!
  const stock = [...payer.warehouse.faceUp, ...payer.warehouse.faceDown]
  const quote = quoteBribe(payer.silver, request.amount, stock.map(c => c.good), request.goods)
  if (quote.error !== undefined) return { error: quote.error }
  if (request.noPayment !== (quote.total === 0)) {
    return { error: 'Confirm No Payment only for an empty bribe.' }
  }

  const moved = transferGoods(payer, recipient, stock, request.goods)
  if (quote.silver || moved.length) {
    record.transfer = { direction: 'received', silver: quote.silver, goods: moved.map(c => c.good) }
  }
  payer.silver -= quote.silver
  recipient.silver += quote.silver
  delete record.disclosure
  // Only the completed transfer survives until this round's review.
  markReturned(game, record)
  return { changed: true }
}

export function readyForReturn(record: Inspection) {
  return record.decision === 'pass' || (record.decision === 'inspect' && record.payment?.state === 'paid')
}

export function confirmReturn(game: Game, seatId: string, request: ReturnRequest) {
  const assignment = validateCrate(game, seatId, request)
  if (assignment.error !== undefined) return { error: assignment.error }
  const { inspectorId } = assignment
  const record = game.inspections.get(seatId)
  if (request.type !== 'return' || !record || !readyForReturn(record) || record.inspectorId !== inspectorId) {
    return { error: 'This crate is not ready for return.' }
  }
  if (record.returnedAt !== undefined) return { changed: false }
  markReturned(game, record)
  return { changed: true }
}
