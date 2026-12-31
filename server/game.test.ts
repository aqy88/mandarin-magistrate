import { expect, it } from 'vitest'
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
