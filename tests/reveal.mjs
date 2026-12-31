import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5196 } })
let browser
try {
  await server.listen()
  browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(15000)
  await page.goto(server.resolvedUrls.local[0] + 'dev-room')
  const tap = name => page.getByRole('button', { name, exact: true }).tap()
  const open = page.locator('.crate-reveal[data-stage=complete]')
  const verdict = page.locator('.verdict[open]')
  const groups = () => verdict.locator('.verdict-group').evaluateAll(sections => sections.map(group =>
    [group.querySelector('h3').textContent, ...Array.from(group.querySelectorAll('.stock-card'),
      stack => stack.querySelector('img').alt + stack.querySelector('b').textContent)]))
  const sample = ['Tea', 'Tea', 'Silk', 'Silk', 'Camphor', 'Opium']
  await page.getByLabel('Seats', { exact: true }).selectOption('6')
  await page.getByText('6/6 seats filled').waitFor()

  for (const count of [6, 5, 4, 3, 2, 1]) {
    if (count < 6) {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await tap('Reset')
    }
    await page.getByLabel('Crate size').selectOption(String(count))
    await tap('Load inspection sample')
    await tap('Preview phone')
    await tap('Take a Look-see')
    await tap('Yes')
    if (count === 6) {
      const playing = page.locator('.crate-reveal[data-stage=playing]')
      await playing.waitFor()
      // Scrub actual browser animations so a slow runner cannot miss a flip.
      const timeline = await playing.evaluate(root => {
        const animations = root.getAnimations({ subtree: true })
        for (const a of animations) a.pause()
        const timings = name => animations.filter(a => a.animationName === name).map(a => {
          const { delay, duration } = a.effect.getTiming()
          return [Math.round(delay), duration]
        })
        const sampleAt = ms => {
          for (const a of animations) a.currentTime = ms
          return Array.from(root.querySelectorAll('.reveal-card'), card =>
            [...card.children].map(img => Number(getComputedStyle(img).opacity)))
        }
        const backs = sampleAt(2600)
        const twoOpen = sampleAt(3750)
        const faces = sampleAt(5500)
        const held = getComputedStyle(root.querySelector('.reveal-claim')).opacity
        const [claim] = root.querySelector('.reveal-claim').getAnimations()
        const { delay, duration } = claim.effect.getTiming()
        for (const a of animations) a.play()
        return { backs, twoOpen, faces, held, claim: [delay, duration],
          flights: timings('crate-fly'), flips: timings('crate-turn') }
      })
      assert.deepEqual(timeline.flights, sample.map((_, i) => [300 + 350 * i, 350]))
      assert.deepEqual(timeline.flips, sample.map((_, i) => [2800 + 450 * i, 450]))
      assert.deepEqual(timeline.backs, sample.map(() => [1, 0]))
      assert.deepEqual(timeline.twoOpen, sample.map((_, i) => i < 2 ? [0, 1] : [1, 0]))
      assert.deepEqual(timeline.faces, sample.map(() => [0, 1]))
      assert.equal(timeline.held, '0')
      assert.deepEqual(timeline.claim, [6700, 300])
    } else {
      assert.equal(await page.locator('.crate-reveal').getAttribute('data-stage'), 'complete')
    }

    await open.waitFor()
    await verdict.waitFor()
    assert.equal(await verdict.locator('h2').textContent(), count <= 2 ? 'Honestly!' : 'Caught!')
    assert.equal(await verdict.locator('strong').textContent(), [0, 2, 4, 2, 4, 6, 10][count] + ' silver')
    if (count === 6) {
      assert.deepEqual(await groups(), [['Admitted Goods', 'Tea×2'], ['Confiscated Goods', 'Camphor×1', 'Silk×2', 'Opium×1']])
      const fade = await verdict.evaluate(el => getComputedStyle(el).animationDuration)
      assert.equal(fade, '0.3s')
    }
    await tap('Back')
    assert.equal(await open.locator('.reveal-back').count(), 0)
    assert.equal(await open.locator('.reveal-claim strong').textContent(), count + ' Tea')
    assert.deepEqual(await open.locator('.reveal-face').evaluateAll(imgs => imgs.map(img => img.alt)), sample.slice(0, count))
    for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
      await page.setViewportSize({ width, height })
      const boxes = await open.locator('.reveal-slot').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
      const rows = Map.groupBy(boxes, box => Math.round(box.top))
      const expected = count < 4 ? [count] : count === 4 ? [2, 2] : [3, count - 3]
      assert.deepEqual([...rows.values()].map(row => row.length), expected, count + ' cards at ' + width)
      for (const row of rows.values()) {
        assert.ok(Math.abs(row[0].left + row.at(-1).right - width) < 2)
        assert.ok(row.every(b => b.top >= 0 && b.bottom <= height && b.left >= 0 && b.right <= width))
      }
    }
    if (count === 6) {
      await tap('Enlarge Opium, card 6')
      await page.locator('dialog.zoom[open]').waitFor()
      await tap('Close')
      await tap('Back to developer room')
      await tap('Preview phone')
      await verdict.waitFor()
      assert.equal(await page.locator('.crate-reveal').getAttribute('data-stage'), 'complete')
      await tap('Back')
    }
    await tap('Back to developer room')
  }
  for (const [id, amount, admitted, seized] of [
    ['honest', 6, ['Tea×3'], []],
    ['salt', 4, ['Tea×2'], ['Salt×1']],
    ['none', 10, [], ['Silk×1', 'Salt×1', 'Opium×1']],
  ]) {
    await tap('Reset')
    await page.getByLabel('Inspection sample', { exact: true }).selectOption(id)
    assert.ok(await page.getByLabel('Crate size').isDisabled())
    await tap('Load inspection sample')
    await tap('Preview phone')
    await tap('Take a Look-see')
    await tap('Yes')
    await verdict.waitFor()
    assert.equal(await verdict.locator('#verdict-demand').textContent(), id === 'honest'
      ? 'You demand 6 silver from the impudent magistrate.'
      : 'The magistrate demands ' + amount + ' silver for your transgressions.')
    const expected = [['Admitted Goods', ...admitted]]
    if (seized.length) expected.push(['Confiscated Goods', ...seized])
    assert.deepEqual(await groups(), expected)
    if (!admitted.length) assert.equal(await verdict.locator('.verdict-group p').textContent(), 'None')
    await page.setViewportSize({ width: 320, height: 480 })
    assert.ok(await verdict.evaluate(dialog => {
      const box = dialog.getBoundingClientRect()
      const buttons = [...dialog.querySelectorAll('button')].map(b => b.getBoundingClientRect())
      return box.width <= innerWidth && box.height <= innerHeight && buttons.length === 2 &&
        buttons.every(b => b.height >= 44 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight)
    }))
    if (id === 'salt') {
      assert.ok(await verdict.locator('.verdict-goods').evaluate(el => el.scrollHeight > el.clientHeight))
    }
    await tap('Back')
    await tap('View Result')
    assert.deepEqual(await groups(), expected)
    await tap('Back')
    await tap('Trade Ledger')
    assert.equal(await page.locator('.ledger-list strong span:first-child').first().textContent(), '50 silver (coins)')
    assert.equal(await page.locator('.ledger-list strong span:last-child').first().textContent(),
      ({ honest: 6, salt: 4, none: 0 })[id] + ' silver (goods)')
    await tap('Close')
    await tap('View Result')
    await tap('Next')
    await page.locator('.crate-return[open]').waitFor()
    assert.equal(await page.locator('#return-title').textContent(), 'Please hand the crate (phone) back to Andy!')
    const delta = id === 'honest' ? amount : -amount
    assert.equal(await page.locator('.purse strong').textContent(), (50 + delta) + ' silver')
    await tap('Confirm')
    await page.getByText('3 inspections remaining').waitFor()
    assert.deepEqual(await page.locator('.warehouse-summary .stock-new').allTextContents(),
      id === 'none' ? [] : [id === 'honest' ? '3 NEW' : '2 NEW'])
    await tap('Trade Ledger')
    const line = page.locator('.warehouse-summary .ledger-page > .payment-line:first-child span')
    const label = id === 'honest' ? ['Compensation', '+6 silver'] : ['Fine', '−' + amount + ' silver']
    assert.deepEqual(await line.allTextContents(), label)
    const coins = await page.locator('.ledger-list strong span:first-child').allTextContents()
    assert.deepEqual(coins, [50 + delta, 50, 50, 50 - delta, 50, 50].map(n => n + ' silver (coins)'))
    await tap('Open warehouse for Andy')
    await page.locator('dialog .ledger-nav').waitFor()
    assert.equal(await page.locator('dialog .payment-line').count(), 0)
    await tap('Close')
    assert.deepEqual(await line.allTextContents(), label)
    await tap('Back to developer room')
  }
  console.log('Passed: timing, layout, verdicts, review, Reduce Motion, payment in both directions and warehouse return.')
} finally {
  await browser?.close()
  await server.close()
}
