import { copiesFor, goods } from '../src/goods.ts'
import type { Score } from '../src/phone'
import type { Game } from './game'

export function finalScores(game: Game): Score[] {
  const entries = game.players.map(player => {
    const cards = [...player.warehouse.faceUp, ...player.warehouse.faceDown]
    const score: Score = { playerId: player.id, coins: player.silver, value: 0,
      honors: [], total: player.silver, rank: 0 }
    return { cards, score }
  })

  for (const good of goods) {
    if (!copiesFor(good, game.roster.capacity)) continue
    const holdings = entries.map(({ cards, score }) => {
      const count = cards.filter(c => c.good === good.id).length
      score.value += count * good.value
      score.total += count * good.value
      return { count, score }
    }).filter(h => h.count > 0).sort((a, b) => b.count - a.count)
    if (!good.bonuses || !holdings.length) continue
    const [first, second] = good.bonuses
    const leaders = holdings.filter(h => h.count === holdings[0].count)
    const runners = holdings.filter(h => h.count === holdings[1]?.count)
    const award = (group: typeof holdings, purse: number, place: 1 | 2) => {
      if (!group.length) return
      const silver = Math.floor(purse / group.length)
      for (const { score } of group) {
        score.honors.push({ good: good.id, silver, place, tied: group.length > 1 })
        score.total += silver
      }
    }
    if (leaders.length > 1) award(leaders, first + second, 1)
    else {
      award(leaders, first, 1)
      award(runners, second, 2)
    }
  }
  const scores = entries.map(e => e.score).sort((a, b) => b.total - a.total)
  scores.forEach((s, i) => { s.rank = scores[i - 1]?.total === s.total ? scores[i - 1].rank : i + 1 })
  return scores
}
