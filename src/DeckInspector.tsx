import type { DeveloperView } from './developer'
import { goods, copiesFor } from './goods'

export function DeckInspector({ room, deck, deal }: Pick<DeveloperView, 'room' | 'deck' | 'deal'>) {
  const counts = new Map(deck.counts.map(row => [row.good, row.count]))
  const rows = goods.map(good => ({
    ...good, actual: counts.get(good.id), expected: copiesFor(good, room.capacity) + (deal?.extraCounts.find(c => c.good === good.id)?.count ?? 0),
  }))
  const legal = rows.filter(row => row.category === 'legal').reduce((n, row) => n + (row.actual ?? 0), 0)
  const valid = deck.total === deck.unique && rows.every(row => row.actual === row.expected)
    && deck.total === rows.reduce((n, row) => n + row.expected, 0)

  return (
    <details className="inspector deck">
      <summary>Deck composition · {deck.total} cards</summary>
      <div>
        <p className={valid ? 'pass' : 'fail'} role="status">
          {valid ? 'Counts match' : 'Check deck'} · {deck.unique} unique IDs
        </p>
        <p>{room.gameId ? 'All locations' : 'Preview'} · {legal} legal · {deck.total - legal} contraband</p>
        <table aria-label="Deck counts and silver amounts">
          <thead><tr><th>Good</th><th>Actual</th><th>Target</th><th>Value</th><th>Fine</th></tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className={row.actual === row.expected ? row.category : 'fail'}>
                <th scope="row">{row.name}</th>
                <td>{row.actual ?? '—'}</td><td>{row.expected}</td>
                <td>{row.value}</td><td>{row.penalty}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>Values and fines are in silver.</p>
      </div>
    </details>
  )
}
