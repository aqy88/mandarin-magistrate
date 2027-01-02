import { Silver } from './Silver'
import { useLayoutEffect, type ReactNode } from 'react'
import { image, countGoods } from './cardArt'
import { goods, type GoodId } from './goods'
import type { ActionReport, NetChange, ReportGood, ReturnedReport } from './phone'
import './reports.css'

const actionNames = { pass: 'Passed', inspect: 'Inspected', bribe: 'Bribed' }
const catalog = [...goods, { id: 'contraband', name: 'Contraband' } as const]
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)

function groups<T extends { id: ReportGood; name: string }>(cards: ReportGood[], types: readonly T[]) {
  return types.flatMap(item => {
    const count = cards.filter(g => g === item.id).length
    return count ? [{ ...item, count, label: count + ' ' + item.name }] : []
  })
}

export function describeBatch(batch: GoodId[]) {
  if (!batch.length) return 'Kept all'
  const counts = countGoods(batch)
  return goods.flatMap(({ id, name }) => {
    const count = counts.get(id)
    return count ? [count === 1 ? name : name + ' × ' + count] : []
  }).join(' · ')
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return <div className="report-line"><span>{label}</span><div>{children}</div></div>
}

function SignedSilver({ amount }: { amount: number }) {
  return <span className={amount > 0 ? 'gain' : amount < 0 ? 'loss' : undefined}><Silver amount={signed(amount)} /></span>
}

export function ActionDetails({ report, official = false }: { report: ActionReport; official?: boolean }) {
  const accepted = groups(report.accepted, catalog)
  const sign = official ? -1 : 1
  const inspected = report.action === 'inspect'
  const honest = inspected && !report.confiscated.length
  const paid = report.action !== 'pass' && report.payment
  const inGoods = paid && groups(paid.goods, catalog).map(g => g.label).join(' · ')
  return <div className="action-details">
    <Line label="Action">{actionNames[report.action]}</Line>
    <Line label="Accepted Goods">{accepted.length
      ? accepted.map(g => <div key={g.id}>{g.label}</div>) : 'None'}</Line>
    {inspected && <Line label="Confiscated Goods">{honest ? 'None' :
      groups(report.confiscated, goods).map(g => <div key={g.id}>
        {g.label} (<SignedSilver amount={-sign * g.count * g.penalty} />)
      </div>)}</Line>}
    {paid && (report.action === 'bribe' || honest || inGoods) &&
      <Line label={report.action === 'bribe' ? 'Paid Bribe' : honest ? 'Compensation' : 'Paid Fine'}>
        {!!paid.silver && <SignedSilver amount={sign * (honest ? 1 : -1) * paid.silver} />}
        {!!paid.silver && inGoods && ' · '}{inGoods}
        {!paid.silver && !inGoods && 'None'}
      </Line>}
    {inspected && report.forgiven > 0 && <Line label="Forgiven"><Silver amount={report.forgiven} /></Line>}
  </div>
}

export function Change({ net, label = 'Net Change' }: { net: NetChange; label?: string }) {
  return <>
    <Line label={label}><span className="net-silver"><SignedSilver amount={net.silver} /></span></Line>
    {!!net.goods.length && <div className="net-goods">
      {catalog.map(({ id, name }) => {
        const count = net.goods.find(g => g.good === id)?.count
        return count && <div className="stock-card" key={id}>
          <img src={image(id === 'contraband' ? 'back' : id)} draggable={false}
            alt={id === 'contraband' ? 'Face-down contraband' : name} />
          <b className={count < 0 ? 'negative' : undefined}>{signed(count)}</b>
        </div>
      })}
    </div>}
  </>
}

export function ReportCopy({ summary, name }: { summary: ReturnedReport; name: (id: string) => string }) {
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  return (
    <article className="report-copy ledger" aria-labelledby="report-title">
      <div className="ledger-brand">Canton <i aria-hidden="true">◆</i> Customs</div>
      <h2 id="report-title">Copy of the<br />Magistrate’s Report</h2>
      <div className="report-scroll" role="region" aria-label="Round reports" tabIndex={0}>
        {summary.merchants.map(({ playerId, count, good, discards, report, net }, index) =>
          <div className="report-entry" key={playerId}>
            <Line label="Merchant"><bdi>{name(playerId)}</bdi>{index === 0 && <span className="report-you">You</span>}</Line>
            <Line label="Discards">{describeBatch(discards)}</Line>
            <Line label="Declaration">{count} {goods.find(g => g.id === good)!.name}</Line>
            <ActionDetails report={report} />
            <Change net={net} />
          </div>)}
        {summary.officials.map(({ playerId, role, net }) =>
          <div className="report-entry" key={playerId}>
            <Line label={role}><bdi>{name(playerId)}</bdi></Line>
            <Change net={net} />
          </div>)}
      </div>
    </article>
  )
}
