import type { DeveloperView } from './developer'
import { goods } from './goods'

export function DealInspector({ view, pending, retry }: {
  view: DeveloperView
  pending: boolean
  retry: () => void
}) {
  const { room, seat, deal } = view
  if (!deal) return null
  const selected = room.players[seat]
  const total = deal.hands.reduce((sum, p) => sum + p.silver, 0)
  const dealt = deal.hands.reduce((sum, p) => sum + p.count, 0)
  return (
    <details className="inspector deal">
      <summary>Opening deal · {dealt} cards dealt</summary>
      <div>
        <p>Draw pile {deal.draw} · Discard pile {deal.discard} · {total} silver</p>
        <table aria-label="Opening balances">
          <thead><tr><th>Player</th><th>Cards</th><th>Silver</th></tr></thead>
          <tbody>
            {deal.hands.map(p => (
              <tr key={p.id} className={p.id === selected.id ? 'selected' : ''}>
                <th scope="row">{room.players.find(player => player.id === p.id)?.name}</th>
                <td>{p.count}</td><td>{p.silver}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>{selected.name} · Deck seed {deal.seed}</p>
        <p className="hand">{deal.selectedHand.map(id => goods.find(g => g.id === id)?.name).join(' · ')}</p>
        {seat === 0 && <button disabled={pending || view.paused} onClick={retry}>Retry Start</button>}
        <p role="status">Start retries · {deal.retries}</p>
      </div>
    </details>
  )
}
