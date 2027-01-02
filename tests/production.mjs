import { checkInvites } from './invites.mjs'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium, webkit } from 'playwright'
import { io } from 'socket.io-client'
import { checkWaiting } from './report-checks.mjs'

async function checkHttp(url) {
  const health = await fetch(url + '/health')
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { ok: true })
  const page = await fetch(url + '/?invite=test')
  assert.equal(page.status, 200)
  assert.equal(page.headers.get('cache-control'), 'no-store')
  const html = await page.text()
  assert.match(html, /<title>Mandarin Magistrate<\/title>/)
  assert.ok(html.includes('rel="manifest" href="/manifest.webmanifest"'))
  assert.ok(html.includes('rel="apple-touch-icon" sizes="180x180" href="/magistrate-180.png"'))
  const manifest = await fetch(url + '/manifest.webmanifest')
  assert.equal(manifest.headers.get('content-type'), 'application/manifest+json')
  const app = await manifest.json()
  assert.equal(app.display, 'standalone')
  assert.equal(app.start_url, '/')
  assert.equal(app.id, '/')
  assert.equal(app.scope, '/')
  assert.deepEqual(app.icons.map(icon => icon.sizes), ['192x192', '512x512'])
  for (const { src, sizes } of [...app.icons, { src: '/magistrate-180.png', sizes: '180x180' }]) {
    const icon = await fetch(url + src)
    assert.equal(icon.headers.get('content-type'), 'image/png')
    assert.equal(icon.headers.get('cache-control'), 'no-cache')
    const png = Buffer.from(await icon.arrayBuffer())
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes)
  }
  for (const ext of ['js', 'css']) {
    const path = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
      .map(match => match[1]).find(p => p.endsWith('.' + ext))
    assert.ok(path)
    const asset = await fetch(url + path, { method: 'HEAD' })
    assert.equal(asset.status, 200)
    assert.match(asset.headers.get('cache-control'), /immutable/)
    assert.ok(Number(asset.headers.get('content-length')) > 0)
  }
  for (const path of ['/assets/missing.js', '/dev-room', '/tests/games/', '/server/socket.ts',
    '/src/main.tsx', '/@vite/client', '/package.json']) {
    const response = await fetch(url + path)
    assert.equal(response.status, 404, path)
    await response.body.cancel()
  }
  assert.equal((await fetch(url, { method: 'POST' })).status, 405)
}

async function checkSockets(url) {
  const options = { forceNew: true, reconnection: false, autoConnect: false }
  const dev = io(url + '/developer', options)
  const clients = ['polling', 'websocket', 'websocket'].map(t => io(url, { ...options, transports: [t] }))
  const event = (socket, name) => once(socket, name, { signal: AbortSignal.timeout(8000) })
  const send = (client, ...args) => client.timeout(5000).emitWithAck(...args)
  try {
    const rejected = event(dev, 'connect_error')
    dev.connect()
    assert.match((await rejected)[0].message, /Invalid namespace/)
    await Promise.all(clients.map(c => {
      const ready = event(c, 'connect')
      c.connect()
      return ready
    }))
    const [host, ...guests] = clients
    const { room } = await send(host, 'createRoom', { hostName: 'Andy', capacity: 3 })
    const { code } = room
    for (const [i, guest] of guests.entries()) {
      const joined = await send(guest, 'joinRoom', { code, name: ['Lin', 'Mei'][i] })
      assert.equal(joined.room.code, code)
    }
    const views = clients.map(c => event(c, 'phoneView'))
    const started = await send(host, 'startGame')
    const phones = (await Promise.all(views)).map(([view]) => view)
    const ids = phones.flatMap(p => p.hand.map(card => card.id))
    assert.equal(new Set(ids).size, 18)
    for (const [i, p] of phones.entries()) {
      assert.equal(p.playerId, started.room.players[i].id)
      assert.equal(p.hand.length, 6)
      assert.ok(!('deck' in p))
      const payload = JSON.stringify(p)
      for (const id of ids) assert.equal(payload.includes(id), p.hand.some(card => card.id === id))
    }
    assert.deepEqual(await send(host, 'tableAction', phones[0].gameId, 'end'), { left: true })
    const join = code => send(guests[0], 'joinRoom', { code, name: 'Lin' })
    assert.match((await join(code)).error, /Room not found/)

    const lobby = await send(host, 'createRoom', { hostName: 'Andy', capacity: 3 })
    const freshCode = lobby.room.code
    const guest = await join(freshCode)
    const cancelled = event(guests[0], 'lobbyCancelled')
    assert.deepEqual(await send(host, 'cancelLobby', freshCode), {})
    await cancelled
    assert.match((await join(freshCode)).error, /Room not found/)
    assert.ok((await send(guests[0], 'resumeSeat', guest.seat.token)).error)
    console.log('Passed HTTP, developer isolation, polling, WebSocket, private hands and lobby cancellation.')
  } finally {
    for (const c of [dev, ...clients]) c.disconnect()
  }
}

const button = (p, name) => p.getByRole('button', { name, exact: true })
const tap = (p, name) => button(p, name).tap()
const heading = (p, name) => p.getByRole('heading', { name, exact: true }).waitFor()
const hand = p => p.locator('.goods-card img').evaluateAll(images => images.map(img => img.alt))

async function play(browser, url, size) {
  const errors = []
  const pages = await Promise.all(Array.from({ length: size }, async () => {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 },
      hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
    p.setDefaultTimeout(15000)
    p.on('pageerror', e => errors.push(e.message))
    await p.goto(url)
    return p
  }))
  const [host, ...guests] = pages
  const phase = name => Promise.all(pages.map(p => heading(p, name)))
  await host.getByRole('radio', { name: String(size) }).tap()
  await host.getByLabel('Host Name').fill('Andy')
  await tap(host, 'Create room')
  const code = await host.locator('.room strong').innerText()
  assert.equal(await host.locator('.playtest-label').count(), 0)
  for (const [i, p] of guests.entries()) {
    assert.ok(await button(host, 'Start Game').isDisabled())
    await tap(p, 'Join with a room code')
    await p.getByLabel('Room Code').fill(code)
    await p.getByLabel('Your Name').fill(['Lin', 'Mei', 'Sam', 'Lily', 'Alex'][i])
    await tap(p, 'Join room')
    await host.getByText((i + 2) + '/' + size + ' seats filled').waitFor()
  }
  // Reopen the app at its clean launch URL in the same session.
  await host.goto(url + '/')
  await host.getByText(size + '/' + size + ' seats filled').waitFor()
  assert.equal(await host.locator('.room strong').innerText(), code)
  await tap(host, 'Start Game')
  await phase('Discard Phase')
  await tap(host, 'Goods Values')
  const art = host.locator('.values-grid img')
  assert.equal(await art.count(), 8)
  await art.evaluateAll(images => Promise.all(images.map(img => img.decode())))
  await tap(host, 'Close')

  // Production deals are random. Discover the roles and verify the actual draw.
  const merchants = []
  const officials = []
  for (const p of pages) {
    assert.equal(await p.locator('.room-reminder').innerText(), 'Room ' + code)
    assert.equal((await hand(p)).length, 6)
    if (await p.locator('.confirm-discard').count()) merchants.push(p)
    else officials.push(p)
  }
  assert.equal(officials.length, size === 6 ? 2 : 1)
  const first = merchants[0]
  const before = await hand(first)
  await first.locator('.goods-card').first().tap()
  await Promise.all(merchants.map(async p => {
    await tap(p, p === first ? 'Confirm Discard' : 'Keep All')
    await tap(p, 'Yes')
  }))
  await phase('Declaration Phase')
  const after = await hand(first)
  assert.equal(await first.locator('.goods-card[data-redrawn]').count(), 1)
  assert.deepEqual(after.slice(1), before.slice(1))
  await first.reload()
  await heading(first, 'Declaration Phase')
  assert.deepEqual(await hand(first), after)
  await Promise.all(merchants.map(async p => {
    await p.locator('.goods-card').first().tap()
    await tap(p, 'Tea')
    await tap(p, 'Confirm Declaration')
  }))
  await phase('Inspection Phase')
  await tap(first, 'Take a Look-see')
  await tap(first, 'Yes')
  await first.locator('.verdict[open]').waitFor()
  assert.equal(await first.locator('.reveal-face').getAttribute('alt'), after[0])
  assert.equal(await first.locator('#verdict-title').textContent(), after[0] === 'Tea' ? 'Honestly!' : 'Caught!')
  await tap(first, 'Next')
  await tap(first, 'Confirm')
  await checkWaiting(first)
  for (const p of merchants.slice(1)) {
    for (const action of ['Pass', 'Yes', 'Confirm']) await tap(p, action)
  }
  await phase('Round Complete')
  for (const p of merchants) assert.equal(await p.locator('.report-entry').count(), size)
  for (const p of officials) assert.equal(await p.locator('.inspection-mark img').count(), merchants.length)
  for (const p of guests) assert.equal(await button(p, 'Admin Menu').count(), 0)
  for (const name of ['Admin Menu', 'End Game', 'End Game for Everyone']) await tap(host, name)
  await Promise.all(pages.map(p => button(p, 'Create room').waitFor()))
  assert.deepEqual(errors, [])
  await Promise.all(pages.map(p => p.close()))
  console.log('Passed ' + size + ' phones, redraw, reconnect, declarations, inspection, reports and host cancellation.')
}

const server = spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'],
})
const exited = once(server, 'exit')
let browser
try {
  const [line] = await Promise.race([once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) }),
    exited.then(() => { throw new Error('Production server exited before listening') })])
  const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(url, line.toString())
  await checkHttp(url)
  await checkSockets(url)
  browser = process.argv.includes('--webkit') ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  await checkInvites(browser, url)
  for (const size of [3, 6]) await play(browser, url, size)
} finally {
  server.kill('SIGTERM')
  await browser?.close()
  await exited
}
