import { nameKey, limitName, type RoomView } from '../src/room.ts'
import type { Card } from './deck'
import type { Game } from './game'
import { finalScores } from './scoring.ts'
import { checkSnapshotGame } from './snapshotChecks.ts'
import { snapshotV1, type SavedGame, type SnapshotV1 } from './snapshotV1.ts'

export type Successor = { code: string; hostId: string }
type Choices = Game['discardChoices']

function saveChoices(choices: Choices): SavedGame['discardChoices'] {
  return Array.from(choices, ([id, batch]) => [id, batch.map(({ card, slot }) => ({ cardId: card.id, slot }))])
}

const ids = (cards: Card[]) => cards.map(card => card.id)

function saveGame(g: Game) {
  return {
    id: g.id, round: g.round, phase: g.phase, roundEnd: g.roundEnd,
    schedule: g.schedule, deck: g.opening.deck, extras: g.extras,
    drawPile: ids(g.drawPile), discardPile: ids(g.discardPile),
    players: g.players.map(p => ({
      id: p.id, silver: p.silver, turnsServed: p.turnsServed, hand: ids(p.hand),
      faceUp: ids(p.warehouse.faceUp), faceDown: ids(p.warehouse.faceDown),
    })),
    discardChoices: saveChoices(g.discardChoices),
    // On completion the current batch is also the last history entry. Store it once.
    discardHistory: Array.from(g.discardHistory).filter(([r]) => r !== g.round)
      .map(([r, choices]) => [r, saveChoices(choices)]),
    pendingRedraws: [...g.pendingRedraws], declarations: [...g.declarations],
    inspections: [...g.inspections], reviews: [...g.reviews],
    supplyState: g.supplyState ?? null, gunboats: g.gunboats, noticeSeen: [...g.noticeSeen],
  }
}

// No sockets, connection flags, timers, reservation tokens or computed getters.
// Return detached bytes immediately so later actions cannot mutate a checkpoint.
export function encodeSnapshot(room: RoomView, game?: Game, successor?: Successor): string {
  return JSON.stringify({
    version: 1,
    room: {
      code: room.code, inviteId: room.inviteId, capacity: room.capacity,
      players: room.players.map(({ id, name }) => ({ id, name })),
      rematch: room.rematch, successor,
    },
    game: game ? saveGame(game) : null,
  })
}

function uniqueMap<K, V>(entries: [K, V][]) {
  const result = new Map(entries)
  if (result.size !== entries.length) throw new Error('Duplicate snapshot key')
  return result
}

function uniqueSet(ids: string[]) {
  const result = new Set(ids)
  if (result.size !== ids.length) throw new Error('Duplicate snapshot ID')
  return result
}

function restoreGame(saved: SavedGame, room: SnapshotV1['room']): Game {
  const playerIds = Object.freeze(room.players.map(p => p.id))
  const catalog = uniqueMap([...saved.deck, ...saved.extras].map(c => [c.id, c]))
  function card(id: string) {
    const found = catalog.get(id)
    if (!found) throw new Error('Unknown snapshot card')
    return found
  }
  function choices(entries: SavedGame['discardChoices']): Choices {
    return uniqueMap(entries.map(([id, batch]) => [id,
      batch.map(({ cardId, slot }) => ({ card: card(cardId), slot }))]))
  }
  const discardChoices = choices(saved.discardChoices)
  const discardHistory = uniqueMap(saved.discardHistory.map(([r, batches]) => [r, choices(batches)]))
  if (discardHistory.has(saved.round)) throw new Error('Duplicate current round in history')
  if (saved.roundEnd) discardHistory.set(saved.round, discardChoices)

  // Rebuild one canonical object per card. Never deal, shuffle or allocate IDs here.
  const game: Game = {
    id: saved.id, round: saved.round, phase: saved.phase, roundEnd: saved.roundEnd,
    roster: Object.freeze({ capacity: room.capacity, playerIds }),
    schedule: saved.schedule,
    opening: { playerIds, deck: Object.freeze(saved.deck), schedule: structuredClone(saved.schedule) },
    players: saved.players.map(p => ({
      id: p.id, silver: p.silver, turnsServed: p.turnsServed, hand: p.hand.map(card),
      warehouse: { faceUp: p.faceUp.map(card), faceDown: p.faceDown.map(card) },
    })),
    drawPile: saved.drawPile.map(card), discardPile: saved.discardPile.map(card),
    discardHistory, discardChoices, pendingRedraws: uniqueSet(saved.pendingRedraws),
    declarations: uniqueMap(saved.declarations), inspections: uniqueMap(saved.inspections),
    reviews: uniqueMap(saved.reviews), noticeSeen: uniqueSet(saved.noticeSeen),
    supplyState: saved.supplyState ?? undefined, gunboats: saved.gunboats, extras: saved.extras,
    scores: undefined,
  }
  checkSnapshotGame(game)
  if (game.roundEnd === 'finished') game.scores = finalScores(game)
  return game
}

export function decodeSnapshot(json: string) {
  const data: unknown = JSON.parse(json)
  if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1) {
    throw new Error('Unsupported room snapshot version')
  }
  const parsed = snapshotV1.safeParse(data)
  if (!parsed.success) throw new Error('Invalid room snapshot format')
  const { room, game } = parsed.data
  const { players, capacity, code, inviteId, successor, rematch } = room
  uniqueSet(players.map(p => p.id))
  uniqueSet(players.map(p => nameKey(p.name)))
  if (players.length > capacity || (game && players.length !== capacity) ||
      players.some(p => p.name !== p.name.trim() || limitName(p.name) !== p.name) ||
      /^[A-Z]{4}$/.test(code) !== !!inviteId || (rematch === 'open') !== !!successor ||
      successor?.code === code || (rematch && game?.roundEnd !== 'finished')) {
    throw new Error('Invalid snapshot roster')
  }
  return { room, game: game ? restoreGame(game, room) : undefined }
}
