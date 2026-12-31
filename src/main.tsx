import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { isTableSize, tableSizes, type TableSize } from './tableSize'
import '@fontsource/cormorant-garamond/latin-700.css'
import './style.css'

function HostScreen() {
  const [players, setPlayers] = useState<TableSize>(3)

  return (
    <main>
      <h1>Mandarin <span>Magistrate</span></h1>
      <section>
        <div className="ornament" aria-hidden="true">◆</div>
        <fieldset>
          <legend>How many players?</legend>
          <div className="choices">
            {tableSizes.map(size => (
              <label key={size}>
                <input
                  type="radio"
                  name="players"
                  value={size}
                  checked={players === size}
                  onChange={event => {
                    const count = Number(event.currentTarget.value)
                    if (isTableSize(count)) setPlayers(count)
                  }}
                />
                <span>{size}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <output>{players} players selected</output>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<HostScreen />)
