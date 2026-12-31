import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5194 } })
let browser
try {
  await server.listen()
  browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const url = server.resolvedUrls.local[0]
  const names = ['Andy', 'Lin', 'Mei', 'Sam', 'Lily', 'Alex']
  const sizes = [[320, 568], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932]]
  const pages = await Promise.all(sizes.map(async ([width, height]) => {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(20000)
    await p.goto(url)
    await p.getByLabel('Host name').waitFor()
    return p
  }))
  const host = pages[0]
  await host.getByRole('radio', { name: '6' }).tap()
  await host.getByLabel('Host name').fill(names[0])
  await host.getByText('Create room', { exact: true }).tap()
  const code = await host.locator('.room strong').innerText()
  await Promise.all(pages.slice(1).map(async (p, i) => {
    await p.locator('.switch').tap()
    await p.getByLabel('Room code').fill(code)
    await p.getByLabel('Your name').fill(names[i + 1])
    await p.getByText('Join room', { exact: true }).tap()
  }))
  await host.getByText('6/6 seats filled').waitFor()
  await host.locator('.start').tap()
  const inspectors = []
  const officials = []
  for (const [i, p] of pages.entries()) {
    await p.locator('.phone').waitFor()
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode()))
    })
    assert.equal(await p.locator('.hand-title h2').innerText(), 'Your Hand')
    assert.equal(await p.locator('.hand-title span').innerText(), 'Tap to Enlarge')
    assert.equal(await p.locator('.phase h1').innerText(), 'Discard Phase')
    assert.equal(await p.locator('.goods-card span').count(), 0)
    assert.equal(await p.locator('.goods-card').count(), 6)
    assert.equal(await p.locator('.official img').count(), 2)
    assert.equal(await p.locator('.developer, .room, .inspector').count(), 0)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const boxes = await p.locator('.goods-card').evaluateAll(cards =>
      cards.map(card => card.getBoundingClientRect().width))
    assert.ok(boxes.every(width => width >= 90))
    const featured = p.locator('.official.featured')
    const who = await featured.locator('bdi').innerText()
    const panels = await p.locator('.official').evaluateAll(items => items.map(item => ({
      bottom: item.getBoundingClientRect().bottom,
      portrait: item.querySelector('img').getBoundingClientRect().top,
      name: item.querySelector('strong').getBoundingClientRect().top,
    })))
    assert.deepEqual(panels[0], panels[1])
    const ribbon = await featured.locator('b').boundingBox()
    assert.ok(ribbon.y < panels[0].bottom && ribbon.y + ribbon.height > panels[0].bottom)
    assert.ok(ribbon.y + ribbon.height <= (await p.locator('.hand-title').boundingBox()).y)
    if (who === names[i]) {
      assert.equal(await featured.locator('b').innerText(), 'You')
      assert.match(await p.locator('.assignment').innerText(), /^You are to inspect .+ and .+\.$/)
      officials.push(who)
    } else {
      assert.equal(await featured.locator('b').innerText(), 'Your Inspector')
      inspectors.push(who)
    }
    await p.locator('.purse').tap()
    await p.locator('dialog[open]').waitFor()
    assert.equal(await p.locator('dialog li').count(), 6)
    assert.equal(await p.locator('dialog li span').filter({ hasText: '(You)' }).textContent(), names[i] + ' (You)')
    assert.deepEqual(await p.locator('dialog li strong').allTextContents(), Array(6).fill('50 silver'))
    await p.getByRole('button', { name: 'Close' }).tap()
    const card = p.locator('.goods-card').last()
    const label = await card.locator('img').getAttribute('alt')
    await card.tap()
    await p.locator('dialog[open] img').waitFor()
    assert.equal(await p.locator('dialog h2').textContent(), label)
    assert.match(await p.locator('dialog strong').textContent(), /Value . · Penalty . silver/)
    await p.getByRole('button', { name: 'Close' }).tap()
  }
  assert.equal(officials.length, 2)
  assert.deepEqual(inspectors.sort(), [...officials, ...officials].sort())
  const hand = () => host.locator('.goods-card img').evaluateAll(images => images.map(img => img.alt))
  const prior = await hand()
  await host.reload()
  await host.locator('.phone').waitFor()
  assert.deepEqual(await hand(), prior)
  console.log('Passed: six private phones, both portraits, 2+2 inspectors, balances, zoom and reload.')
} finally {
  await browser?.close()
  await server.close()
}
