import assert from 'node:assert/strict'
import { checkWaiting } from './report-checks.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'
import { plan, label, names, catalog, legal, value } from './games/plan.mjs'

const argv = process.argv.slice(2)
const touch = argv.includes('--touch')
const safari = argv.includes('--webkit')
const sizes = [[320,568],[375,667],[390,844],[393,852],[412,915],[430,932]]
const button = (p, name) => p.getByRole('button', { name, exact: true })
const heading = (p, name) => p.getByRole('heading', { name, exact: true }).waitFor()
const hand = p => p.locator('.goods-card img').evaluateAll(nodes => nodes.map(n => n.alt))
const target = async locator => {
  if (touch) return locator.tap()
  // Use real DOM controls and server acknowledgements. The fast path avoids
  // synthesizing thousands of physical touches in the complete-game matrix.
  await locator.and(locator.page().locator(':enabled:visible')).evaluate(el => el.click())
}
const tap = (p, text) => target(button(p, text))
async function select(p, slots) {
  for (const slot of slots) await target(p.locator('.goods-card').nth(slot))
  assert.equal(await p.locator('.goods-card[data-selected]').count(), slots.length)
}
const counts = cards => catalog.flatMap(id => {
  const n = cards.filter(g => g === id).length
  return n ? [label(id) + (n > 1 ? ' × ' + n : '')] : []
}).join(' · ') || 'Kept all'

async function open(pages, url, seed) {
  await Promise.all(pages.map(p => p.goto(url)))
  const [host, ...guests] = pages
  await host.getByRole('radio', { name: String(pages.length) }).tap()
  await host.getByLabel('Host Name').fill(names[0])
  await tap(host, 'Create room')
  const code = await host.locator('.room strong').innerText()
  assert.equal(await host.locator('.playtest-label').textContent(), 'Playtest · Seed ' + seed)
  // Join serially to pin the seat order, even on a slow machine.
  for (const [i, p] of guests.entries()) {
    assert.ok(await button(host, 'Start Game').isDisabled())
    await tap(p, 'Join with a room code')
    await p.getByLabel('Room Code').fill(code)
    await p.getByLabel('Your Name').fill(names[i + 1])
    await tap(p, 'Join room')
    await host.getByText((i + 2) + '/' + pages.length + ' seats filled').waitFor()
  }
  await tap(host, 'Start Game')
}

async function inspect(pages, move, last) {
  const { seat, inspector, decision, payment, silver, compensation, due } = move
  const p = pages[seat]
  await tap(p, { pass: 'Pass', inspect: 'Take a Look-see', bribe: 'Bribe' }[decision])
  await tap(p, 'Yes')
  let handoff = true
  if (decision === 'inspect') {
    await p.locator('.verdict[open]').waitFor()
    assert.equal(await p.locator('#verdict-title').textContent(), compensation ? 'Honestly!' : 'Caught!')
    assert.equal(await p.locator('#verdict-demand strong').textContent(), due + ' silver')
    assert.deepEqual(await p.locator('.reveal-face').evaluateAll(imgs => imgs.map(i => i.alt)), move.packed.map(label))
    await tap(p, 'Next')
    if (silver < due) {
      const payer = compensation ? pages[inspector] : p
      if (!compensation) await tap(p, 'Review Payment')
      for (const id of payment) await tap(payer, 'Add ' + label(id))
      await tap(payer, 'Confirm Payment')
      handoff = compensation
    }
  }
  if (decision === 'bribe') {
    handoff = false
    await tap(p, 'Settle Bribe')
    if (silver) await p.getByLabel('Silver', { exact: true }).fill(String(silver))
    for (const id of payment) await tap(p, 'Add ' + label(id))
    const sum = payment.reduce((total, id) => total + value(id), silver)
    assert.equal(await p.locator('.bribe-total span').textContent(), sum + ' silver')
    await tap(p, sum ? 'Pay Bribe' : 'No Payment')
    await target(button(p.getByRole('dialog'), sum ? 'Confirm Payment' : 'No Payment'))
  }
  if (handoff) await tap(p, 'Confirm')
  if (last) await p.locator('.report-copy').waitFor()
  else await checkWaiting(p)
}

async function playRound(pages, r, final, previous) {
  const all = fn => Promise.all(pages.map(fn))
  if (r.round > 1) {
    await tap(pages[0], 'Advance to next round')
    if (final) {
      await pages[0].locator('.gunboats[open]').waitFor()
      for (const p of pages.slice(1)) assert.equal(await p.locator('.gunboats').count(), 0)
    }
    await Promise.all(pages.slice(1).map(p => tap(p, 'Advance to next round')))
    if (final) await all(async p => {
      await p.locator('.gunboats[open]').waitFor()
      assert.equal(await p.locator('#gunboat-title').textContent(),
        'We are firing upon the Qing forts! All trade ends next round.')
      await tap(p, 'Continue')
      await p.locator('.gunboats').waitFor({ state: 'detached' })
    })
  }
  await all(async (p, seat) => {
    await heading(p, 'Discard Phase')
    await p.locator('.card-slot[data-flight]').first().waitFor({ state: 'detached' })
    assert.equal(await p.locator('.round').textContent(), 'Round ' + r.round + ' / ' +
      (final ? r.round : pages.length === 6 ? 9 : 3 * pages.length))
    assert.deepEqual(await hand(p), r.before[seat].map(label))
    assert.deepEqual(await p.locator('.official bdi').allTextContents(), r.officials.map(a => names[a.official]))
    const move = r.moves.find(m => m.seat === seat)
    assert.equal(await p.locator('.confirm-discard').count(), Number(!!move))
    assert.equal(await p.locator('.official.featured bdi').textContent(), names[move?.inspector ?? seat])
    assert.equal(await p.locator('.last-round').count(), Number(final))
  })
  await Promise.all(r.moves.map(async m => {
    const p = pages[m.seat]
    await select(p, m.discard)
    await tap(p, m.discard.length ? 'Confirm Discard' : 'Keep All')
    await tap(p, 'Yes')
  }))
  await all(async (p, seat) => {
    await heading(p, 'Declaration Phase')
    assert.deepEqual(await hand(p), r.after[seat].map(label))
    assert.equal(await p.locator('.manifest').count(), 0)
  })
  await Promise.all(r.moves.map(async m => {
    const p = pages[m.seat]
    assert.equal(await p.locator('.crate-label button').count(), pages.length === 3 ? 3 : 4)
    assert.equal(await p.locator('.packed-discards p').textContent(), counts(m.discarded))
    await select(p, m.slots)
    await tap(p, label(m.good))
    await tap(p, 'Confirm Declaration')
  }))
  await all(async (p, seat) => {
    await heading(p, 'Inspection Phase')
    const m = r.moves.find(move => move.seat === seat)
    assert.equal(await button(p, 'Trade Ledger').isDisabled(), !!m)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (m) {
      assert.equal(await p.locator('.manifest').count(), 1)
      assert.equal(await p.locator('.declared-good img').getAttribute('alt'), label(m.good))
      assert.equal(await p.locator('.declared-good b').textContent(), '×' + m.packed.length)
    } else {
      assert.deepEqual(await p.locator('.manifest').evaluateAll(rows => rows.map(row =>
        ['bdi','strong','p','small'].map(s => row.querySelector(s)?.textContent ?? ''))),
      r.moves.map(move => [names[move.seat], move.packed.length + ' ' + label(move.good),
        'Discards: ' + counts(move.discarded), move.inspector === seat ? 'Your inspection' : '']))
    }
  })
  for (const move of r.moves) await inspect(pages, move, move === r.moves.at(-1))
  await all(async (p, seat) => {
    await heading(p, final ? 'Game Over' : 'Round Complete')
    assert.equal(await p.locator('.purse strong').textContent(), r.end[seat].coins + ' silver')
    assert.equal(await p.locator('.next-round').textContent(), final ? 'View Final Scores' : 'Advance to next round')
    const official = r.officials.some(a => a.official === seat)
    if (official) {
      assert.equal(await p.locator('.inspection-mark img').count(), r.moves.length)
      assert.equal(await p.locator('.manifest .action-details').count(), r.moves.length)
      assert.equal(await p.locator('.official-net').count(), r.officials.length)
    } else {
      assert.equal(await p.locator('.report-copy [role=status]').count(), 0)
      const batches = await p.locator('.report-entry:has(.action-details)').evaluateAll(nodes => nodes.map(el => [
        el.querySelector('bdi').textContent, el.children[1].textContent, el.children[2].firstChild.textContent,
      ]))
      assert.deepEqual(batches.sort(), r.moves.map(m =>
        [names[m.seat], 'Discards' + counts(m.discarded), 'Declaration']).sort())
    }
    // Verify each entry against changes to independently simulated stocks and
    // coins. Other players' hidden goods may only appear as one card back.
    const rows = await p.locator(official ? '.manifest' : '.report-entry').evaluateAll(entries => entries.map(entry => ({
      who: entry.querySelector('bdi').textContent, self: !!entry.querySelector('.report-you'),
      coins: entry.querySelector('.net-silver').textContent,
      cards: [...entry.querySelectorAll('.net-goods .stock-card')].map(el =>
        [el.querySelector('img').alt, el.querySelector('b').textContent]),
    })))
    assert.equal(rows.length, pages.length)
    if (!official) assert.equal(rows[0].who, names[seat])
    assert.equal(new Set(rows.map(row => row.who)).size, pages.length)
    const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
    for (const row of rows) {
      const i = names.indexOf(row.who)
      const start = previous?.[i] ?? { coins: 50, stock: [] }
      assert.equal(row.self, !official && i === seat)
      assert.equal(row.coins, signed(r.end[i].coins - start.coins) + ' silver')
      const mask = id => i === seat || legal(id) ? label(id) : 'Face-down contraband'
      const visible = [...new Set(catalog.map(mask))]
      const count = (stock, name) => stock.filter(id => mask(id) === name).length
      assert.deepEqual(row.cards, visible.flatMap(name => {
        const delta = count(r.end[i].stock, name) - count(start.stock, name)
        return delta ? [[name, signed(delta)]] : []
      }))
    }
  })
}

async function run(browser, url, game) {
  const errors = []
  const pages = await Promise.all(sizes.slice(0, game.size).map(async ([width,height]) => {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true,
      reducedMotion: argv.includes('--motion') ? 'no-preference' : 'reduce' })
    p.setDefaultTimeout(15000)
    p.on('pageerror', err => errors.push(err.message))
    p.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()) })
    return p
  }))
  try {
    await open(pages, url, game.seed)
    for (const r of game.rounds) {
      console.log(game.variant, game.seed, 'round', r.round, '/', game.rounds.length)
      await playRound(pages, r, r === game.rounds.at(-1), game.rounds[r.round - 2]?.end)
    }
    await Promise.all(pages.map(async p => {
      await tap(p, 'View Final Scores')
      await heading(p, 'Final Scores')
      assert.deepEqual(await p.locator('.score-rows summary').evaluateAll(rows =>
        rows.map(row => [...row.querySelectorAll('.medal')].map(m => [m.dataset.good, Number(m.dataset.place)]))),
      game.scores.map(s => [...s.honors].sort((a, b) => a.place - b.place).map(h => [h.good, h.place])))
      assert.deepEqual(await p.locator('.score-rows details').evaluateAll(rows =>
        rows.map(row => [...row.querySelectorAll('.awards span')].map(el => el.textContent))),
      game.scores.map(s => [...s.honors].sort((a, b) => a.place - b.place).map(h =>
        label(h.good) + ' · ' + (h.place === 1 ? 'First' : 'Second') + ' Merchant +' + h.silver + (h.tied ? ' (Tie)' : ''))))
      assert.ok(await p.locator('.score-rows').evaluate(el => el.scrollWidth <= el.clientWidth))
      assert.deepEqual(await p.locator('.score-rows summary').evaluateAll(rows => rows.map(row =>
        ['.rank','bdi','strong','small'].map(s => row.querySelector(s).textContent))),
      game.scores.map(s => [String(s.rank), names[s.seat], String(s.total),
        'Coins ' + s.coins + ' · Goods ' + s.value + ' · Honors ' + (s.total - s.coins - s.value)]))
    }))
    await tap(pages[1], 'Play again')
    await button(pages[1], 'Waiting for host…').waitFor()
    if (game.size === 3) {
      await tap(pages[0], 'Main Menu')
      await button(pages[1], 'Create room').waitFor()
      await button(pages[2], 'Host left').waitFor()
    } else {
      await tap(pages[0], 'Play again')
      await pages[0].locator('.room strong').waitFor()
      assert.ok(await button(pages[0], 'Start Game').isDisabled())
      await pages[1].getByText('Leave Lobby', { exact: true }).waitFor()
      await pages[0].getByText('2/' + game.size + ' seats filled').waitFor()
      assert.deepEqual(await pages[0].locator('li bdi').allTextContents(), names.slice(0, 2))
    }
    await tap(pages[2], 'Main Menu')
    await button(pages[2], 'Create room').waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS', game.size, game.variant, game.scores.map(s => names[s.seat] + ' ' + s.total).join(', '))
  } catch (e) {
    console.error(await Promise.all(pages.map(p => p.locator('body').innerText().then(t => t.slice(-380)).catch(() => 'closed'))))
    throw e
  } finally {
    await Promise.all(pages.map(p => p.context().close()))
  }
}

const server = await createServer({ mode: 'playtest', server: { host: '127.0.0.1', port: 5201, hmr: false, watch: null } })
let browser
try {
  await server.listen()
  browser = safari ? await webkit.launch() : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const selected = argv.filter(s => !s.startsWith('--'))
  for (const key of selected.length ? selected : ['3','4','5','6','gunboats','debt']) {
    assert.ok(['3','4','5','6','gunboats','debt'].includes(key), 'Use 3, 4, 5, 6, gunboats or debt')
    const game = key === 'gunboats' ? plan(5, key) : key === 'debt' ? plan(4, key) : plan(Number(key))
    await run(browser, server.resolvedUrls.local[0], game)
  }
} finally {
  await browser?.close()
  await server.close()
}
