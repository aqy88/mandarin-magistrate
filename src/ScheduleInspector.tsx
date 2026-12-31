import type { DeveloperView } from './developer'

export function ScheduleInspector({ view }: { view: DeveloperView }) {
  const { room, schedule, scheduleSeed, seat } = view
  if (!room.gameId || !schedule) return null
  const paired = room.capacity === 6

  const names = new Map(room.players.map(player => [player.id, player.name]))
  const current = room.players[seat]
  const turns = schedule.filter(row => row.assignments.some(a => a.magistrate === current.id))
  return (
    <details className="inspector schedule">
      <summary>Magistrate schedule · {schedule.length} rounds</summary>
      <div>
        <p>Seed {scheduleSeed} · {current.name} serves in rounds {turns.map(t => t.round).join(', ')}</p>
        <table aria-label="Magistrate assignments">
          <thead><tr><th>Round</th><th>{paired ? 'Official' : 'Magistrate'}</th><th>Merchants</th></tr></thead>
          {[1, 2, 3].map(rotation => (
            <tbody key={rotation}>
              <tr><th colSpan={3}>Rotation {rotation}</th></tr>
              {schedule.filter(r => r.rotation === rotation).map(r =>
                r.assignments.map(a => (
                  <tr key={r.round + a.magistrate} className={a.magistrate === current.id ? 'selected' : ''}>
                    <td>{r.round}</td>
                    <td>
                      {names.get(a.magistrate)}
                      {paired && <small>{a.role}</small>}
                      {paired && a.merchants.includes(current.id) && <small className="inspector-label">Your Inspector</small>}
                    </td>
                    <td>{a.merchants.map(id => names.get(id)).join(', ')}</td>
                  </tr>
                )))}
            </tbody>
          ))}
        </table>
      </div>
    </details>
  )
}
