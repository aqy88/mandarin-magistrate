import './silver.css'

// Keep the unit in the reading order without making a screen reader pronounce 銀.
export function Silver({ amount }: { amount: number | string }) {
  return <data className="silver-amount" value={amount}>
    {amount}<i className="visually-hidden"> silver</i><i className="silver-coin" aria-hidden="true" />
  </data>
}
