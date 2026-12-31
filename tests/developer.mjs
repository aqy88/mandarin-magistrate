import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { io } from 'socket.io-client'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5190 } })
let browser, live
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(10000)
  await page.goto(url)
  await page.getByLabel('Host name').waitFor()
  assert.equal(await page.locator('.developer').count(), 0)
  live = io(url)
  const request = { hostName: 'Live', capacity: 4 }
  const original = await live.timeout(3000).emitWithAck('createRoom', request)
  assert.equal(original.room.occupied, 1)
  await assert.rejects(live.timeout(400).emitWithAck('control', { type: 'reset', capacity: 6 }))
  await page.goto(url + 'dev-room')
  const button = name => page.getByRole('button', { name, exact: true })
  const seats = page.getByLabel('Seats', { exact: true })
  const view = page.getByLabel('View as')
  const start = button('Start Game')
  async function checkOpening(size, expectedHand) {
    const remaining = (size === 3 ? 156 : 204) - size * 6
    const summary = page.locator('.deal summary')
    await summary.tap()
    await page.getByText(`Draw pile ${remaining} · Discard pile 0 · ${size * 50} silver`).waitFor()
    const hand = page.locator('.deal .hand')
    assert.equal(await hand.innerText(), expectedHand)
    assert.deepEqual(await page.locator('.deal tbody td').allTextContents(), Array(size).fill(['6', '50']).flat())
    await button('Retry Start').tap()
    await page.getByText('Start retries · 1').waitFor()
    assert.equal(await hand.innerText(), expectedHand)
    await view.selectOption('1')
    await page.getByText('Lin · Deck seed 11').waitFor()
    assert.equal(await button('Retry Start').count(), 0)
    await view.selectOption('0')
    await button('Retry Start').waitFor()
    assert.equal(await hand.innerText(), expectedHand)
    await summary.tap()
  }
  await start.waitFor()
  await page.locator('.deck summary').tap()
  for (const count of [3, 4, 5, 6]) {
    await seats.selectOption(String(count))
    await page.getByText(count + '/' + count + ' seats filled').waitFor()
    const total = count === 3 ? 156 : 204
    await page.getByText('Counts match · ' + total + ' unique IDs').waitFor()
    const expected = count === 3 ? [48, 36, 0, 24, 18, 16, 9, 5] : [48, 36, 36, 24, 22, 21, 12, 5]
    const actual = await page.locator('.deck tbody td:first-of-type').allTextContents()
    assert.deepEqual(actual.map(Number), expected)
    assert.ok(await page.locator('.deck').evaluate(el => el.scrollWidth <= el.clientWidth))
  }
  await page.locator('.deck summary').tap()
  const names = await page.locator('li bdi').allTextContents()
  await button('Pause').tap()
  await button('Resume').waitFor()
  assert.ok(await start.isDisabled())
  await view.selectOption('5')
  await start.waitFor({ state: 'hidden' })
  await button('Resume').tap()
  await view.selectOption('0')
  await start.tap()
  await page.getByText('Game started').waitFor()
  await checkOpening(6, 'Camphor · Tea · Camphor · Silk · Camphor · Opium')
  for (const [seat, player, featured] of [[0, 'Andy', 'Sam'], [1, 'Lin', 'Alex'], [5, 'Alex', 'Alex']]) {
    await view.selectOption(String(seat))
    await button('Preview phone').tap()
    await page.locator('.phone').waitFor()
    assert.equal(await page.locator('.hand-title h2').innerText(), 'Your Hand')
    await page.locator('.purse').tap()
    await page.getByText(player + ' (You)', { exact: true }).waitFor()
    await button('Close').tap()
    assert.equal(await page.locator('.official.featured bdi').innerText(), featured)
    if (seat === 0) {
      assert.deepEqual(await page.locator('.goods-card img').evaluateAll(images => images.map(img => img.alt)),
        ['Camphor', 'Tea', 'Camphor', 'Silk', 'Camphor', 'Opium'])
    }
    await button('Back to developer room').tap()
  }
  await view.selectOption('0')
  await button('Preview phone').tap()
  const cards = page.locator('.goods-card')
  const marked = page.locator('.goods-card[data-selected]')
  await button('Keep All').tap()
  await page.getByText('Are you sure you want to keep all cards?').waitFor()
  await button('No').tap()
  for (let i = 0; i < 6; i++) await cards.nth(i).tap()
  assert.equal(await marked.count(), 5)
  assert.equal(await cards.last().getAttribute('aria-pressed'), 'false')
  assert.equal(await marked.first().locator('img').evaluate(img => getComputedStyle(img).outlineStyle), 'solid')
  await button('Confirm Discard').tap()
  await page.getByText('Are you sure you want to discard these cards?').waitFor()
  assert.equal(await page.locator('.review-cards img').count(), 5)
  await button('No').tap()
  assert.equal(await marked.count(), 5)
  await cards.first().tap()
  assert.equal(await marked.count(), 4)
  await button('Confirm Discard').tap()
  await button('Yes').tap()
  await page.getByText('Waiting for 3 merchants').waitFor()
  assert.ok(await button('Confirmed').isDisabled())
  await cards.first().tap()
  assert.equal(await marked.count(), 4)
  await button('Back to developer room').tap()
  await page.locator('.deal summary').tap()
  await page.getByText('Draw pile 168 · Discard pile 0 · 300 silver').waitFor()
  await page.locator('.deal summary').tap()
  for (const seat of ['1', '2', '4']) {
    await view.selectOption(seat)
    await button('Preview phone').tap()
    await button('Keep All').tap()
    await button('Yes').tap()
    await button('Confirmed').waitFor()
    await button('Back to developer room').tap()
  }
  await view.selectOption('3')
  await button('Preview phone').tap()
  await button('View Discards').tap()
  const report = page.locator('.discard-report')
  assert.deepEqual(await report.locator('bdi').allTextContents(), ['Andy', 'Lin', 'Mei', 'Lily'])
  assert.deepEqual(await report.locator('span').allTextContents(),
    ['Tea · Camphor × 2 · Silk', 'Kept all', 'Kept all', 'Kept all'])
  await button('Close').tap()
  await button('Back to developer room').tap()
  await view.selectOption('0')
  await page.locator('.schedule summary').tap()
  await page.getByText(/Andy serves in rounds 3, 6, 9/).waitFor()
  assert.equal(await page.locator('.schedule tbody td:first-child').count(), 18)
  assert.equal(await page.locator('.schedule').getByText('Sub-Magistrate', { exact: true }).count(), 9)
  const inspectors = page.locator('.schedule td:has(.inspector-label)')
  assert.equal(await inspectors.count(), 6)
  assert.match(await inspectors.first().textContent(), /^SamSub-Magistrate/)
  await view.selectOption('5')
  await page.getByText(/Alex serves in rounds 1, 4, 7/).waitFor()
  assert.deepEqual(await page.locator('.schedule .selected td:last-child').allTextContents(),
    ['Mei, Lin', 'Sam, Andy', 'Lily, Lin'])
  assert.equal(await inspectors.count(), 6)
  assert.match(await inspectors.first().textContent(), /^LilyMagistrate/)
  assert.ok(await page.locator('.schedule').evaluate(el => el.scrollWidth <= el.clientWidth))
  await page.locator('.schedule summary').tap()
  await page.locator('.deck summary').tap()
  await page.getByText('All locations · 144 legal · 60 contraband').waitFor()
  await page.locator('.deck summary').tap()
  await view.selectOption('3')
  await button('Reset').tap()
  await start.waitFor()
  assert.equal(await view.inputValue(), '0')
  assert.deepEqual(await page.locator('li bdi').allTextContents(), names)
  for (const order of [
    ['Lin', 'Mei', 'Andy'],
    ['Mei', 'Sam', 'Andy', 'Lin'],
    ['Mei', 'Sam', 'Lily', 'Andy', 'Lin'],
  ]) {
    await seats.selectOption(String(order.length))
    await page.getByText(order.length + '/' + order.length + ' seats filled').waitFor()
    await start.tap()
    await checkOpening(order.length, [
      'Tea · Tea · Tea · Tea · Camphor · Silk',
      'Camphor · Silk · Tea · Camphor · Camphor · Tea',
      'Camphor · Opium · Salt · Silk · Tea · Tea',
    ][order.length - 3])
    await page.locator('.schedule summary').tap()
    const officials = page.locator('.schedule tbody td:nth-child(2)')
    assert.deepEqual(await officials.allTextContents(), [...order, ...order, ...order])
    await view.selectOption('1')
    await page.getByText(/Lin serves in rounds/).waitFor()
    assert.deepEqual(await page.locator('.schedule .selected td:nth-child(2)').allTextContents(), ['Lin', 'Lin', 'Lin'])
    assert.ok(await page.locator('.schedule').evaluate(el => el.scrollWidth <= el.clientWidth))
    await button('Reset').tap()
    await start.waitFor()
    assert.equal(await page.locator('.schedule').count(), 0)
  }
  assert.deepEqual(await live.timeout(3000).emitWithAck('createRoom', request), original)
  console.log('Passed: all sizes, perspective, pause, start, reset and live room isolation.')
} finally {
  live?.disconnect()
  await browser?.close()
  await server.close()
}
