import { randomUUID } from 'node:crypto'
import type { Inspection } from './inspection'
import type { PhoneView } from '../src/phone'
import type { GoodId } from '../src/goods'
import type { RoomView } from '../src/room'
import type { ScheduledRound } from '../src/schedule'
import { buildDeck, type Card } from './deck.ts'
import { scheduleOfficials } from './schedule.ts'
import { shuffled } from './shuffle.ts'

// Private replay data. Cards here are a record, never another playable pile.
export type Opening = {
  playerIds: readonly string[]
  deck: readonly Card[]
  schedule: ScheduledRound[]
}

export function dealOpening(opening: Opening) {
  const drawPile = [...opening.deck]
  const players = opening.playerIds.map(id => ({
    id, silver: 50, turnsServed: 0, hand: [] as Card[],
    warehouse: { faceUp: [] as Card[], faceDown: [] as Card[] },
  }))
  for (let pass = 0; pass < 6; pass++) {
    for (const player of players) {
      const card = drawPile.pop()
      if (!card) throw new Error('Insufficient cards for opening deal')
      player.hand.push(card)
    }
  }
  return { players, drawPile, discardPile: [] as Card[] }
}

type DiscardChoices = Map<string, readonly { card: Card; slot: number }[]>

export function createGame(room: RoomView, scheduleSeed?: number, deckSeed?: number) {
  const playerIds = Object.freeze(room.players.map(player => player.id))
  const schedule = scheduleOfficials(playerIds, scheduleSeed)
  const opening = {
    playerIds,
    schedule: structuredClone(schedule),
    deck: Object.freeze(shuffled(buildDeck(room.capacity), deckSeed)),
  }
  const game = {
    id: randomUUID(),
    round: 1,
    phase: 'Discard' as PhoneView['phase'],
    inspections: new Map<string, Inspection>(),
    pendingRedraws: new Set<string>(),
    declarations: new Map<string, { cardIds: string[]; good: GoodId }>(),
    // Records reference the selected cards independently of their playable location.
    discardChoices: new Map() as DiscardChoices,
    discardHistory: new Map<number, DiscardChoices>(),
    roundEnd: undefined as PhoneView['roundEnd'],
    reviews: new Map<string, PhoneView>(),
    supplyState: deckSeed === undefined ? undefined : deckSeed + 10000,
    gunboats: false,
    noticeSeen: new Set<string>(),
    extras: [] as Card[],
    scores: undefined as PhoneView['scores'],
    schedule,
    opening,
    ...dealOpening(opening),
    roster: Object.freeze({ capacity: room.capacity, playerIds }),
  }
  verifyGame(game)
  return game
}

export type Game = ReturnType<typeof createGame>

export function activeCards(game: Game) {
  return [...game.drawPile, ...game.discardPile, ...game.players.flatMap(p => [
    ...p.hand, ...p.warehouse.faceUp, ...p.warehouse.faceDown,
  ])]
}

export function verifyGame(game: Game) {
  const remaining = new Set([...game.opening.deck, ...game.extras].map(card => card.id))
  if (remaining.size !== game.opening.deck.length + game.extras.length) throw new Error('Duplicate card ID')
  for (const card of activeCards(game)) {
    if (!remaining.delete(card.id)) throw new Error('Duplicate or unknown card')
  }
  if (remaining.size) throw new Error('Missing card')
  const total = game.players.reduce((sum, player) => sum + player.silver, 0)
  if (total !== 50 * game.roster.capacity) throw new Error('Incorrect silver total')
}
