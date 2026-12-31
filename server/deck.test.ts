import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { goods } from '../src/goods'
import { tableSizes } from '../src/tableSize'
import { buildDeck, inspectDeck } from './deck'
import { createRoomStore } from './rooms'

it.each(tableSizes)('constructs the section 2 deck for %i players', capacity => {
  const cards = buildDeck(capacity)
  const total = capacity === 3 ? 156 : 204
  expect(cards).toHaveLength(total)
  expect(new Set(cards.map(card => card.id)).size).toBe(total)
  const counts = capacity === 3 ? [48, 36, 0, 24, 18, 16, 9, 5] : [48, 36, 36, 24, 22, 21, 12, 5]
  const ids = ['tea', 'camphor', 'porcelain', 'silk', 'salt', 'opium', 'guns', 'christian-literature']
  expect(ids.map(id => cards.filter(c => c.good === id).length)).toEqual(counts)
  expect(inspectDeck(cards)).toEqual({ total, unique: total,
    counts: ids.map((good, i) => ({ good, count: counts[i] })) })
})

it('matches the large deck CSV and section 2 silver values, penalties and bonuses', () => {
  const csv = readFileSync(new URL('../assets/deck.csv', import.meta.url), 'utf8')
  expect(csv.trim().split(/\r?\n/).slice(1)).toEqual(goods.map(g =>
    [g.id, g.name, g.category, g.copies[1], g.value, g.penalty, 'cards/' + g.id + '.png'].join(',')))
  expect(goods.map(g => g.value)).toEqual([2, 3, 3, 4, 6, 7, 8, 9])
  expect(goods.map(g => g.penalty)).toEqual([2, 2, 2, 2, 4, 4, 4, 4])
  expect(goods.map(g => g.bonuses)).toEqual([[20, 10], [15, 10], [15, 10], [10, 5], null, null, null, null])
})

it('reports duplicate IDs and missing cards from the supplied pile', () => {
  const cards = buildDeck(3)
  cards.pop()
  cards[1] = cards[0]
  expect(inspectDeck(cards)).toMatchObject({ total: 155, unique: 154 })
  expect(inspectDeck(cards).counts.at(-1)?.count).toBe(4)
})

it('retains the private deck on a repeated start', () => {
  const rooms = createRoomStore()
  const result = rooms.create({ hostName: 'A', capacity: 3 })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (const name of ['B', 'C']) rooms.join({ name, code: room.code })
  rooms.start(room)
  const game = rooms.gameFor(room)!
  expect(game.drawPile).toHaveLength(156)
  expect(game.discardPile).toEqual([])
  const ids = game.drawPile.map(c => c.id)
  rooms.start(room)
  expect(rooms.gameFor(room)?.drawPile.map(c => c.id)).toEqual(ids)
  expect(JSON.stringify(room)).not.toContain('drawPile')
})
