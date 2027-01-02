import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5188 } })
const connections = new Set()
server.httpServer.on('upgrade', (request, stream) => {
  if (!request.url.startsWith('/socket.io/')) return
  connections.add(stream)
  stream.once('close', () => connections.delete(stream))
})

let browser
try {
  await server.listen()
  browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const url = server.resolvedUrls.local[0]

  async function phone(context) {
    const device = context ?? await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    })
    const page = await device.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(url)
    await page.getByLabel('Host Name').waitFor()
    return page
  }

  const [host, guest, third, outsider] = await Promise.all(Array.from({ length: 4 }, () => phone()))
  await host.getByLabel('Host Name').fill('1234567890123456')
  assert.equal(await host.getByLabel('Host Name').inputValue(), '123456789012345')
  await host.getByLabel('Host Name').fill('Andy')
  await host.getByText('Create room', { exact: true }).tap()
  assert.equal(await host.title(), 'Mandarin Magistrate')
  let code = await host.locator('.room strong').innerText()
  const start = host.getByRole('button', { name: 'Start Game' })
  assert.ok(await start.isDisabled())

  async function join(page, name) {
    await page.getByText('Join with a room code').tap()
    assert.match(code, /^[A-Z]{4}$/)
    await page.getByLabel('Room code').fill(code.toLowerCase())
    await page.getByLabel('Your name').fill('1234567890123456')
    assert.equal(await page.getByLabel('Your name').inputValue(), '123456789012345')
    await page.getByLabel('Your name').fill(name)
    await page.getByText('Join room', { exact: true }).tap()
  }

  async function checkRoster(page) {
    await page.getByText('3/3 seats filled').waitFor()
    assert.equal(await page.locator('.room strong').innerText(), code)
    assert.deepEqual(await page.locator('li bdi').allTextContents(), ['Andy', 'Lin', 'Mei'])
    const gaps = await page.locator('li').evaluateAll(rows => rows.map(row =>
      row.querySelector('.identity i').getBoundingClientRect().left -
      row.querySelector('.seat-number').getBoundingClientRect().right))
    assert.ok(gaps.every(gap => gap >= 8), `Seat number to status dot gaps: ${gaps}`)
  }

  await join(guest, 'Lin')
  await host.getByText('2/3 seats filled').waitFor()
  const cancel = host.getByRole('button', { name: 'Cancel Lobby' })
  await guest.getByText('2/3 seats filled').waitFor()
  assert.equal(await guest.locator('.cancel-lobby').count(), 0)
  assert.ok(await host.locator('.start + .cancel-lobby').isEnabled())
  await cancel.tap()
  await host.getByRole('dialog').getByRole('button', { name: 'Back' }).tap()
  assert.equal(await host.locator('.room strong').innerText(), code)
  await cancel.tap()
  await host.getByRole('dialog').getByRole('button', { name: 'Cancel Lobby' }).tap()
  for (const page of [host, guest]) {
    await page.getByText('Create room', { exact: true }).waitFor()
    await page.reload()
    await page.getByLabel('Host Name').waitFor()
  }
  await host.getByLabel('Host Name').fill('Andy')
  await host.getByText('Create room', { exact: true }).tap()
  code = await host.locator('.room strong').innerText()
  await join(guest, 'Lin')
  await host.getByText('2/3 seats filled').waitFor()
  await join(third, 'Mei')
  await checkRoster(host)
  assert.ok(await start.isEnabled())
  await checkRoster(third)
  assert.equal(await third.locator('.start').count(), 0)
  assert.equal(await host.getByRole('button', { name: 'Leave Lobby' }).count(), 0)
  await third.getByRole('button', { name: 'Leave Lobby' }).tap()
  await third.getByText('Create room', { exact: true }).waitFor()
  for (const page of [host, guest]) await page.getByText('2/3 seats filled').waitFor()
  assert.ok(await start.isDisabled())
  await third.reload()
  await third.getByLabel('Host Name').waitFor()
  await join(third, 'Mei')
  await checkRoster(host)
  assert.ok(await start.isEnabled())

  // Closing a tab drops its session storage but retains the phone's saved seat.
  const device = guest.context()
  await guest.close()
  const offline = host.locator('li').filter({ hasText: 'Lin' }).getByText('Offline')
  await offline.waitFor()
  await checkRoster(host)
  assert.ok(await start.isDisabled())
  await join(outsider, 'Lin')
  await outsider.getByText(/name is taken/).waitFor()
  const returned = await phone(device)
  await join(returned, 'Lin')
  await checkRoster(returned)
  await offline.waitFor({ state: 'hidden' })
  assert.ok(await start.isEnabled())
  assert.equal(await returned.locator('select').count(), 0)

  await host.reload()
  await checkRoster(host)
  await host.getByLabel('Table size').selectOption('4')
  await returned.getByText('3/4 seats filled').waitFor()
  assert.ok(await start.isDisabled())

  // Interrupt the real Socket.IO connections without touching Vite's reload channel.
  await host.waitForFunction(() => !document.querySelector('select')?.disabled)
  assert.ok(connections.size >= 3)
  for (const stream of connections) stream.destroy()
  await host.getByText(/Connection lost/).waitFor()
  await host.getByLabel('Table size').selectOption('3')
  for (const page of [host, returned, third]) {
    await checkRoster(page)
    await page.locator('.offline-label').first().waitFor({ state: 'hidden' })
  }
  // Tap twice at the same coordinates, even if the first tap removes the button.
  await start.scrollIntoViewIfNeeded()
  const box = await start.boundingBox()
  for (let i = 0; i < 2; i++) {
    await host.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  async function checkStarted(page, isHost = page === host) {
    await page.locator('.phone').waitFor()
    assert.equal(await page.locator('.phase h1').innerText(), 'Discard Phase')
    await page.locator('.redraw-back').first().waitFor({ state: 'detached' })
    assert.equal(await page.locator('.room-reminder').innerText(), 'Room ' + code)
    assert.equal(await page.locator('.host-trigger').count(), Number(isHost))
    assert.equal(await page.locator('dialog[open], .goods-card[data-selected]').count(), 0)
    if (isHost) {
      await page.getByRole('button', { name: 'Admin Menu' }).tap()
      assert.equal(await page.locator('.host-options strong').innerText(), code)
      await page.getByRole('button', { name: 'Close', exact: true }).tap()
    }
    assert.equal(await page.locator('.goods-card').count(), 6)
    assert.equal(await page.locator('.official').count(), 1)
    assert.equal(await page.locator('select, button.remove, button.start').count(), 0)
  }
  for (const page of [host, returned, third]) await checkStarted(page)
  const hand = p => p.locator('.goods-card img').evaluateAll(images => images.map(img => img.alt))
  const before = await hand(host)
  const thirdHand = await hand(third)
  await host.reload()
  await checkStarted(host)
  assert.deepEqual(await hand(host), before)
  await third.reload()
  await checkStarted(third)
  assert.deepEqual(await hand(third), thirdHand)
  // Recover the closed host tab using only the code visible on a guest phone.
  const context = host.context()
  await host.close()
  await third.getByText('Offline · Andy').waitFor()
  code = await third.locator('.room-reminder strong').innerText()
  const reopened = await phone(context)
  await join(reopened, 'Andy')
  await checkStarted(reopened, true)
  assert.deepEqual(await hand(reopened), before)
  console.log('Passed: new-tab host recovery, status spacing, reconnect, Start eligibility, double tap and locked roster.')
} finally {
  await browser?.close()
  await server.close()
}
