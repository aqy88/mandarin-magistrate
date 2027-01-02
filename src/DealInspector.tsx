import { Silver } from './Silver'
import type { DeveloperView } from './developer'
import { goods } from './goods'

export function DealInspector({ view, pending, retry }: {
  view: DeveloperView
  pending: boolean
  retry: () => void
}) {
  const { room, seat, deal } = view
  if (!deal || !view.phone) return null
  const { round } = deal
  const { phase } = view.phone
  const selected = room.players[seat]
  const total = deal.hands.reduce((sum, p) => sum + p.silver, 0)
  const dealt = deal.hands.reduce((sum, p) => sum + p.count, 0)
  return (
    <details className="inspector deal">
      <summary>{round === 1 && phase === 'Discard' ? 'Opening deal' : 'Round ' + round} · {dealt} cards in hand</summary>
      <div>
        <p>Draw pile {deal.draw} · Discard pile {deal.discard} · <Silver amount={total} /></p>
        {view.phone.round !== round && <p>Reviewing round {view.phone.round} on this phone</p>}
        {view.phone.gunboats && <p>Gunboats · {deal.extras} extra cards</p>}
        <table aria-label="Hands and balances">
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
        <p>Official turns served</p>
        <p className="turns">{deal.hands.map((p, i) => room.players[i].name + ' ' + p.turnsServed).join(' · ')}</p>
        <p>{selected.name} · Deck seed {deal.seed}</p>
        <p className="hand">{deal.selectedHand.map(id => goods.find(g => g.id === id)?.name).join(' · ')}</p>
        {seat === 0 && <button disabled={pending || view.paused} onClick={retry}>Retry Start</button>}
        <p role="status">Start retries · {deal.retries}</p>
      </div>
    </details>
  )
}
