import assert from 'node:assert/strict'
import { finishSample } from './report-checks.mjs'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5197 } })
let browser
try {
  await server.listen()
  browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(25000)
  await page.goto(server.resolvedUrls.local[0] + 'dev-room')
  const tap = name => page.getByRole('button', { name, exact: true }).tap()
  const button = name => page.getByRole('button', { name, exact: true })
  const switchTo = async seat => {
    await tap('Back to developer room')
    await page.getByLabel('View as').selectOption(String(seat))
    await tap('Preview phone')
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByLabel('Seats', { exact: true }).selectOption('6')
  await page.getByText('6/6 seats filled').waitFor()
  for (const [sample, coins, changes, forgiven] of [
    ['cleared', '0 silver', [], 0],
    ['mixed', '−2 silver', ['−1', '−1'], 0],
    ['short', '−2 silver', ['−1'], 6],
    ['empty', '0 silver', [], 12],
    ['official', '+1 silver', ['+3', '+1', '+1'], 0],
  ]) {
    await tap('Reset')
    await page.getByLabel('Inspection sample', { exact: true }).selectOption(sample)
    await tap('Load inspection sample')
    await tap('Preview phone')
    await tap('Take a Look-see')
    await tap('Yes')
    await tap('Next')
    await page.locator('.payment-panel').waitFor()
    const official = sample === 'official'
    if (official) {
      await page.getByText('Awaiting Payment').waitFor()
      assert.equal(await page.locator('.payment-good').count(), 0)
      await switchTo(3)
      await page.getByText('Pay Compensation').waitFor()
    } else {
      assert.equal(await page.locator('.payment-good').count(), 0)
      assert.equal(await page.locator('.payment-panel h2').textContent(), 'Return phone (crate) to Andy')
      const due = sample === 'cleared' ? 4 : sample === 'empty' ? 12 : 10
      assert.equal(await page.locator('.payment-panel p').textContent(),
        'Andy must pay off remaining penalty of ' + due + ' silver.')
      assert.equal(await page.locator('.payment-panel p strong').textContent(), due + ' silver')
      await tap('Review Payment')
    }
    const pay = button('Confirm Payment')
    await pay.waitFor()
    assert.match(await page.locator('.debt-amounts span').nth(1).textContent(), /^Paid[012] silver$/)
    assert.equal(await pay.isEnabled(), sample === 'empty')
    assert.equal(await page.locator('.purse strong').textContent(), '0 silver')
    assert.equal(await button('Add Salt').count(), 0)
    if (sample === 'cleared') {
      await tap('Add Tea')
      assert.ok(await pay.isDisabled())
      await tap('Add Tea')
      assert.ok(await button('Add Tea').isDisabled())
    } else if (sample === 'empty') {
      assert.equal(await page.locator('.ledger-page .payment-notice').textContent(),
        'Insufficient funds! Remaining 12 silver penalty forgiven.')
    } else {
      const good = official ? 'Camphor' : 'Silk'
      await tap('Add ' + good)
      if (sample === 'short') {
        assert.equal(await page.locator('.payment-notice').textContent(),
          'Insufficient funds! Remaining 6 silver penalty forgiven.')
      } else {
        assert.ok(await pay.isDisabled())
        await tap('Add Salt')
        assert.ok(await pay.isEnabled())
        await tap('Remove ' + good)
        assert.ok(await pay.isDisabled())
        assert.equal(await button('Add Salt').count(), 0)
        assert.equal(await page.locator('.payment-totals b').first().textContent(), '0 silver')
        await tap('Add ' + good)
        await tap('Add Salt')
        if (official) {
          assert.equal(await page.locator('.payment-notice').textContent(),
            'Overpayment of 4 silver Andy keeps goods worth 9 silver. You get no change.')
        } else assert.equal(await page.locator('.payment-notice').count(), 0)
      }
    }
    assert.ok(await pay.isEnabled())
    await page.setViewportSize({ width: 320, height: 568 })
    assert.ok(await page.locator('.payment-form').evaluate(el =>
      el.scrollWidth <= el.clientWidth && [...el.querySelectorAll('button')].every(b => b.offsetHeight >= 44)))
    await tap('Confirm Payment')
    if (official) {
      await page.locator('.assignment').waitFor()
      await switchTo(0)
      await page.locator('.crate-return[open]').waitFor()
      await tap('Confirm')
    }
    const summary = await finishSample(page)
    assert.equal(await page.locator('.crate-return').count(), 0)
    assert.equal(await summary.locator('.net-silver').textContent(), coins)
    assert.deepEqual(await summary.locator('.net-goods b').allTextContents(), changes)
    assert.deepEqual(await summary.locator('.report-line').filter({ hasText: 'Forgiven' }).locator('div').allTextContents(),
      forgiven ? [forgiven + ' silver'] : [])
    assert.equal(await summary.locator('.report-line').filter({ hasText: 'Compensation' }).count(), Number(official))
    assert.ok(await page.locator('.report-scroll').evaluate(el => el.scrollWidth === el.clientWidth))
    assert.equal(await page.locator('.purse strong').textContent(), official ? '51 silver' : '0 silver')
    await tap('Trade Ledger')
    await tap('Open warehouse for Andy')
    await page.locator('dialog .ledger-nav').waitFor()
    assert.equal(await page.locator('dialog .report-line').count(), 0)
    await tap('Close')
    await tap('Back to developer room')
    await page.setViewportSize({ width: 390, height: 844 })
  }
  console.log('Passed: private debtor selection, cleared goods, contraband, overpayment, forgiveness and temporary summaries.')
} finally {
  await browser?.close()
  await server.close()
}
