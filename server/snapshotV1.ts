// Server-only storage format. A snapshot is never a RoomView or a socket payload.
// Ordered entry arrays preserve insertion order (in particular, inspection order).
import type { UUID } from 'node:crypto'
import { z } from 'zod'
import { goods } from '../src/goods.ts'
import { tableSizes } from '../src/tableSize.ts'

const object = z.strictObject
const id = z.string().min(1)
const amount = z.int().nonnegative()
const round = z.int().min(1).max(15)
const good = z.enum(goods.map(g => g.id))
const card = object({ id, good })
const role = z.enum(['Magistrate', 'Sub-Magistrate'])
const crate = z.array(good).min(1).max(6)
const slot = z.int().min(0).max(5)
const batch = z.array(object({ cardId: id, slot })).max(5)
const choices = z.array(z.tuple([id, batch]))
const declaration = object({ cardIds: z.array(id).min(1).max(6), good })

const transfer = object({
  direction: z.enum(['received', 'paid']), silver: amount, goods: z.array(good),
})
const inspectionBase = {
  inspectorId: id, cards: crate, returnedAt: amount.optional(), transfer: transfer.optional(),
}
const inspection = z.discriminatedUnion('decision', [
  object({ ...inspectionBase, decision: z.literal('pass') }),
  object({ ...inspectionBase, decision: z.literal('bribe'),
    disclosure: object({ version: z.int().positive(), open: z.boolean() }).optional() }),
  object({ ...inspectionBase, decision: z.literal('inspect'),
    result: object({ kind: z.enum(['fine', 'compensation']), amount,
      admitted: z.array(good), confiscated: z.array(good) }),
    payment: z.discriminatedUnion('state', [
      object({ state: z.literal('pending'), payerId: id, silver: amount }),
      object({ state: z.literal('paid'), payerId: id, silver: amount, goodsValue: amount }),
    ]).optional(),
  }),
])

// A lagging player can only be viewing a completed, non-final round. Limit the
// stored phone payload to that subset: no active crates, disclosures or prompts.
const reported = z.union([good, z.literal('contraband')])
const payment = object({ silver: amount, goods: z.array(reported) })
const accepted = z.array(reported)
const report = z.discriminatedUnion('action', [
  object({ action: z.literal('pass'), accepted }),
  object({ action: z.literal('bribe'), accepted, payment }),
  object({ action: z.literal('inspect'), accepted, payment, confiscated: z.array(good), forgiven: amount }),
])
const net = object({ silver: z.int(), goods: z.array(object({ good: reported, count: z.int() })) })
const review = object({
  gameId: id, playerId: id, round, totalRounds: round, phase: z.literal('Inspection'),
  roundEnd: z.literal('next'), waiting: z.literal(0), redrawing: z.literal(false),
  hand: z.array(card).max(6), inspectorId: id.optional(), merchantIds: z.array(id),
  warehouses: z.array(object({ playerId: id, faceUp: z.array(good), hiddenCount: amount,
    ownHidden: z.array(good).optional() })),
  balances: z.array(object({ id, silver: amount })),
  officials: z.array(object({ id, role, net: net.optional() })),
  claims: z.array(object({ playerId: id, count: amount, good, complete: z.literal(true), report, net })).optional(),
  discardReport: z.array(object({ playerId: id, goods: z.array(good) })).optional(),
  ownDiscard: z.array(object({ good, slot })).optional(),
  inspection: object({
    state: z.literal('returned'), remaining: z.literal(0),
    merchants: z.array(object({ playerId: id, good, count: amount, discards: z.array(good), report, net })),
    officials: z.array(object({ playerId: id, role, net })),
  }).optional(),
})

const game = object({
  id: z.uuidv4().transform(value => value as UUID), round, phase: z.enum(['Discard', 'Declaration', 'Inspection']),
  roundEnd: z.enum(['next', 'finished']).optional(),
  schedule: z.array(object({ round, rotation: z.int().min(1).max(3),
    assignments: z.array(object({ role, magistrate: id, merchants: z.array(id) })) })),
  deck: z.array(card), extras: z.array(card), drawPile: z.array(id), discardPile: z.array(id),
  players: z.array(object({ id, silver: amount, turnsServed: z.int().min(0).max(3),
    hand: z.array(id).max(6), faceUp: z.array(id), faceDown: z.array(id) })),
  discardChoices: choices, discardHistory: z.array(z.tuple([round, choices])),
  pendingRedraws: z.array(id), declarations: z.array(z.tuple([id, declaration])),
  inspections: z.array(z.tuple([id, inspection])), reviews: z.array(z.tuple([id, review])),
  supplyState: z.uint32().nullable(), gunboats: z.boolean(), noticeSeen: z.array(id),
})

export const snapshotV1 = object({
  version: z.literal(1),
  room: object({
    code: id, inviteId: z.string().regex(/^[a-f0-9]{12}$/).optional(),
    capacity: z.literal(tableSizes),
    players: z.array(object({ id, name: id })).min(1).max(6),
    rematch: z.enum(['open', 'declined']).optional(),
    successor: object({ code: id, hostId: id }).optional(),
  }),
  game: game.nullable(),
})
export type SnapshotV1 = z.infer<typeof snapshotV1>
export type SavedGame = z.infer<typeof game>
