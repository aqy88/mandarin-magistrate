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
    await p.getByLabel('Host Name').waitFor()
    return p
  }))
  const host = pages[0]
  const gameFont = await host.locator('.game-title').evaluate(el => getComputedStyle(el).fontFamily)
  async function checkType(page, selector) {
    const fonts = await page.locator(selector).evaluateAll(nodes =>
      nodes.map(el => getComputedStyle(el).fontFamily))
    assert.deepEqual([...new Set(fonts)], [gameFont], selector)
  }
  await checkType(host, 'legend, .choices span, form input, form button, form > label')
  assert.equal(await host.locator('label[for=name]').textContent(), 'Host Name')
  assert.equal(await host.locator('form legend').evaluate(el => getComputedStyle(el).textAlign), 'center')
  assert.equal(await host.locator('label[for=name]').evaluate(el => getComputedStyle(el).textAlign), 'left')
  await host.getByRole('radio', { name: '6' }).tap()
  await host.getByLabel('Host Name').fill(names[0])
  await host.getByText('Create room', { exact: true }).tap()
  const code = await host.locator('.room strong').innerText()
  await Promise.all(pages.slice(1).map(async (p, i) => {
    await p.locator('.switch').tap()
    await p.getByLabel('Room code').fill(code)
    await p.getByLabel('Your name').fill(names[i + 1])
    await p.getByText('Join room', { exact: true }).tap()
  }))
  await host.getByText('6/6 seats filled').waitFor()
  await checkType(host, '.room strong, .identity, .seat-summary select, .room button')
  // Capture both stages before tapping. By the time we check the last phone,
  // its whole deal may have finished.
  async function watchDeal(p) {
    await p.evaluate(() => {
      window.deal = []
      const observer = new MutationObserver(() => {
        const slots = [...document.querySelectorAll('.card-slot[data-flight]')]
        if (!slots.length) return
        const stage = slots[0].dataset.flight
        if (window.deal.at(-1)?.stage === stage) return
        window.deal.push({
          stage,
          positions: slots.map(s => [...s.parentElement.children].indexOf(s)),
          backs: slots.every(s => s.inert && s.querySelector('.redraw-back')?.src.endsWith('back.webp')),
          locked: !document.querySelector('.confirm-discard:enabled'),
        })
        if (stage === 'flip') observer.disconnect()
      })
      observer.observe(document.body, { subtree: true, childList: true, attributes: true })
    })
  }
  async function checkDeal(p, positions) {
    await p.locator('.card-slot[data-flight]').first().waitFor({ state: 'detached' })
    const stages = positions.length ? ['in', 'flip'] : []
    assert.deepEqual(await p.evaluate(() => window.deal),
      stages.map(stage => ({ stage, positions, backs: true, locked: true })))
    assert.equal(await p.locator('.goods-card img').count(), 6)
  }
  await Promise.all(pages.map(watchDeal))
  await host.locator('.start').tap()
  const merchants = []
  const inspectors = []
  const officials = []
  for (const [i, p] of pages.entries()) {
    await p.locator('.phone').waitFor()
    await checkDeal(p, [0, 1, 2, 3, 4, 5])
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode()))
    })
    await checkType(p, '.honors-trigger, .hand-title, .gestures span, .official, .purse, .ledger-trigger, .confirm-discard, footer')
    const finishes = await p.locator('.honors-trigger, .ledger-trigger').evaluateAll(buttons =>
      buttons.map(button => [getComputedStyle(button).backgroundImage, getComputedStyle(button).boxShadow]))
    assert.deepEqual(finishes[0], finishes[1])
    assert.equal(await p.locator('.hand-title h2').innerText(), 'Your Hand')
    await p.getByText('Hold to Enlarge', { exact: true }).waitFor()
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
      merchants.push(p)
      inspectors.push(who)
    }
    const balance = p.locator('.purse strong')
    assert.equal(await balance.textContent(), '50 silver')
    assert.ok(await balance.locator('.silver-coin').evaluate(coin => {
      const parent = coin.parentElement
      const box = coin.getBoundingClientRect()
      const value = document.createRange()
      value.selectNodeContents(parent.firstChild)
      return coin.getAttribute('aria-hidden') === 'true' && parent.textContent === '50 silver' &&
        Math.abs(box.height - parseFloat(getComputedStyle(parent).fontSize)) < 1 &&
        box.left > value.getBoundingClientRect().right && box.height === box.width
    }))
    await balance.tap()
    assert.equal(await p.locator('dialog[open]').count(), 0)
    await p.getByRole('button', { name: 'Trade Ledger', exact: true }).tap()
    await p.getByRole('dialog', { name: 'Trade Ledger' }).waitFor()
    assert.equal(await p.locator('dialog li').count(), 6)
    assert.equal(await p.locator('dialog h2, dialog .ledger-brand').count(), 0)
    assert.equal(await p.locator('dialog li span').filter({ hasText: '(You)' }).textContent(), names[i] + ' (You)')
    assert.deepEqual(await p.locator('.ledger-list strong span').allTextContents(),
      Array(6).fill(['50 silver (coins)', '0 silver (goods)']).flat())
    assert.equal(await p.locator('.ledger-list .silver-coin').count(), 12)
    assert.ok(await p.locator('.ledger-list li > span').evaluateAll(nodes => nodes.every(n =>
      n.offsetHeight <= 2.3 * parseFloat(getComputedStyle(n).fontSize))))
    const sketches = p.locator('dialog li > span + strong + button img')
    assert.equal(await sketches.count(), 6)
    await sketches.first().evaluate(img => img.decode())
    assert.ok(await p.locator('.ledger-list').evaluate(list => {
      const style = getComputedStyle(list)
      return style.borderTopWidth === '0px' && style.borderBottomWidth === '0px'
    }))
    const crates = p.getByRole('button', { name: 'Open warehouse for Andy' })
    const target = await crates.boundingBox()
    assert.ok(target.width >= 44 && target.height >= 44)
    const sketch = await sketches.first().boundingBox()
    assert.ok(target.width - sketch.width >= 16 && target.height - sketch.height >= 16)
    assert.equal(await p.locator('.warehouse-link:focus').count(), 0)
    if (i === 0) {
      await p.keyboard.press('Tab')
      assert.ok(await crates.evaluate(button =>
        button === document.activeElement && getComputedStyle(button).outlineStyle !== 'none'))
    }
    await crates.tap()
    await p.getByText('No goods stored yet.').waitFor()
    assert.ok(await p.locator('.ledger-brand').evaluate(el =>
      el.scrollWidth <= el.clientWidth && el.offsetHeight < 30))
    await p.getByRole('button', { name: 'Close' }).tap()
    const card = p.locator('.goods-card').last()
    const label = await card.locator('img').getAttribute('alt')
    const merchant = who !== names[i]
    const confirm = p.locator('.confirm-discard')
    if (merchant) assert.ok(await confirm.isEnabled())
    else assert.equal(await confirm.count(), 0)
    assert.equal(await p.getByText('Tap to Discard').count(), Number(merchant))
    assert.equal(await p.locator('.inactive .goods-card').count(), merchant ? 0 : 6)
    await card.tap()
    const marked = p.locator('.goods-card[data-selected]')
    assert.equal(await marked.count(), Number(merchant))
    assert.equal(await p.locator('dialog[open]').count(), 0)
    const zoom = p.locator('dialog.zoom[open]')
    await card.scrollIntoViewIfNeeded()
    if (browser.browserType() === chromium) {
      const session = await p.context().newCDPSession(p)
      // The assignment adds a row when the shortest phone is an official.
      // Measure where Close appears so the hold starts and ends over it for either role.
      let closeTarget
      if (i === 0) {
        await card.press('Enter')
        const close = zoom.locator('button')
        await close.waitFor()
        closeTarget = await close.boundingBox()
        await close.tap()
        await zoom.waitFor({ state: 'hidden' })
        await p.evaluate(() => window.scrollTo(0, 0))
      }
      const box = await card.boundingBox()
      const top = closeTarget ? Math.max(box.y, closeTarget.y) : box.y
      const bottom = closeTarget ? Math.min(box.y + box.height, closeTarget.y + closeTarget.height) : box.y + box.height
      assert.ok(bottom > top, JSON.stringify({ box, closeTarget }))
      const touchPoints = [{ x: box.x + box.width / 2, y: (top + bottom) / 2 }]
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
      await zoom.waitFor()
      if (i === 0) {
        const close = await zoom.locator('button').boundingBox()
        assert.ok(touchPoints[0].y >= close.y && touchPoints[0].y < close.y + close.height)
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await session.detach()
    } else {
      await card.click({ delay: 650 })
    }
    await zoom.waitFor()
    assert.equal(await zoom.getAttribute('aria-label'), label)
    assert.equal(await zoom.locator('img').getAttribute('src'), await card.locator('img').getAttribute('src'))
    assert.equal(await zoom.innerText(), 'Close')
    assert.deepEqual(await zoom.locator('img').evaluate(img => {
      const style = getComputedStyle(img)
      return [img.draggable, style.pointerEvents, style.userSelect || style.webkitUserSelect]
    }), [false, 'none', 'none'])
    await p.getByRole('button', { name: 'Close' }).tap()
    assert.equal(await marked.count(), Number(merchant))
    await card.tap()
    assert.equal(await marked.count(), 0)
    if (merchant) assert.equal(await confirm.innerText(), 'Keep All')
  }
  assert.equal(officials.length, 2)
  assert.deepEqual(inspectors.toSorted(), [...officials, ...officials].sort())
  const hand = p => p.locator('.goods-card img').evaluateAll(images => images.map(img => img.alt))
  const prior = await Promise.all(pages.map(hand))
  const exchanges = [merchants[0], merchants.at(-1)]
  const inspectorsAtTable = pages.filter(p => !merchants.includes(p))
  for (const p of inspectorsAtTable) await p.evaluate(() => {
    const actions = document.querySelector('.discard-actions')
    new MutationObserver(() => {
      if (actions.querySelector('[role=status]').textContent === 'Dealing replacement cards…') {
        window.waitedForDeal = !actions.querySelector('button')
      }
    }).observe(actions, { subtree: true, characterData: true, childList: true })
  })
  // Observe both waves in the browser, including when the final confirmation
  // delivers a new hand in the same update as the discarded cards.
  for (const p of exchanges) await p.evaluate(() => {
    window.flights = []
    new MutationObserver(() => {
      const slot = document.querySelector('[data-flight=out], [data-flight=in], [data-flight=flip]')
      const animation = slot?.querySelector('button')?.getAnimations()[0]
      if (!animation || window.flights.at(-1)?.direction === slot.dataset.flight) return
      const direction = slot.dataset.flight
      if (direction === 'flip') {
        window.flights.push({ direction, phase: document.querySelector('.phase h1').textContent })
        animation.finished.then(() => { window.flipped = true }, () => {})
        return
      }
      const frames = animation.effect.getKeyframes()
      const x = new DOMMatrix(frames.at(direction === 'out' ? -1 : 0).transform).m41
      const box = slot.getBoundingClientRect()
      const clearsEdge = direction === 'out' ? box.left + x > innerWidth : box.right + x < 0
      window.flights.push({ direction, clearsEdge })
      const checkWidth = () => {
        if (document.scrollingElement.scrollWidth > innerWidth) window.overflowed = true
        if (animation.playState === 'running') requestAnimationFrame(checkWidth)
      }
      checkWidth()
    }).observe(document.querySelector('.card-grid'), { subtree: true, attributes: true, childList: true })
  })
  for (const [i, p] of merchants.entries()) {
    if (i === merchants.length - 1) {
      await merchants[0].locator('[data-flight=empty]').waitFor()
      assert.deepEqual(await hand(merchants[0]), prior[pages.indexOf(merchants[0])].slice(1))
      assert.equal(await merchants[0].locator('.goods-card[data-selected]').count(), 0)
      assert.equal(await merchants[0].locator('.goods-card[data-redrawn]').count(), 0)
      for (const official of pages.filter(page => !merchants.includes(page))) {
        await official.getByText('Waiting for 1 merchant', { exact: true }).waitFor()
        assert.equal(await official.locator('.confirm-discard').count(), 0)
      }
    }
    if (exchanges.includes(p)) await p.locator('.goods-card').first().tap()
    await p.locator('.confirm-discard').tap()
    await p.getByRole('button', { name: 'Yes' }).tap()
    if (i < merchants.length - 1) {
      await p.getByRole('button', { name: 'Confirmed', exact: true }).waitFor()
      assert.ok(await p.locator('.confirm-discard').isDisabled())
    }
  }
  for (const p of pages) {
    await p.getByText('Declaration Phase', { exact: true }).waitFor()
    assert.equal(await p.locator('.goods-card[data-selected]').count(), 0)
    assert.equal(await p.locator('.goods-card[data-redrawn]').count(), Number(exchanges.includes(p)))
  }
  for (const p of inspectorsAtTable) {
    assert.equal(await p.evaluate(() => window.waitedForDeal), true)
    await p.getByText('Awaiting merchant declarations...').waitFor()
    assert.equal(await p.locator('.confirm-discard').count(), 0)
  }
  for (const p of exchanges) {
    assert.equal(await p.evaluate(() => !!window.overflowed), false)
    assert.deepEqual(await p.evaluate(() => window.flights),
      [{ direction: 'out', clearsEdge: true }, { direction: 'in', clearsEdge: true },
        { direction: 'flip', phase: 'Discard Phase' }])
    assert.equal(await p.evaluate(() => window.flipped), true)
    assert.equal(await p.locator('.redraw-back').count(), 0)
  }
  const after = await Promise.all(pages.map(hand))
  for (const [i, p] of pages.entries()) {
    const start = exchanges.includes(p) ? 1 : 0
    assert.deepEqual(after[i].slice(start), prior[i].slice(start))
  }
  for (const p of new Set([host, merchants[0]])) {
    await p.reload()
    await p.getByText('Declaration Phase', { exact: true }).waitFor()
    assert.deepEqual(await hand(p), after[pages.indexOf(p)])
    assert.equal(await p.locator('.confirm-discard:disabled').count(), Number(merchants.includes(p)))
    assert.equal(await p.locator('.goods-card[data-selected]').count(), 0)
    assert.equal(await p.locator('.goods-card[data-redrawn]').count(), Number(exchanges.includes(p)))
  }
  const [first] = inspectorsAtTable
  await first.reload()
  await first.getByText('Awaiting merchant declarations...').waitFor()
  for (const [i, p] of merchants.entries()) {
    const confirm = p.getByRole('button', { name: 'Confirm Declaration' })
    await checkType(p, '.crate-label button, .packed-discards p, .packed-discards h3, .confirm-discard')
    assert.equal(await p.locator('.packing .goods-card').count(), 6)
    assert.deepEqual(await hand(p), after[pages.indexOf(p)])
    assert.equal(await p.locator('.packing [data-redrawn]').count(), Number(exchanges.includes(p)))
    assert.ok(await confirm.isDisabled())
    await p.locator('.goods-card').first().tap()
    await p.getByRole('button', { name: 'Tea', exact: true }).tap()
    assert.equal(await p.locator('.packing [role=status]').count(), 0)
    assert.equal(await p.locator('.packed-discards h3').innerText(), 'Your Discards')
    const discard = exchanges.includes(p) ? prior[pages.indexOf(p)][0] : 'Kept all'
    assert.equal(await p.locator('.packed-discards p').innerText(), discard)
    if (!i) {
      await p.getByRole('button', { name: 'Trade Honors' }).tap()
      await p.getByRole('dialog', { name: 'Canton Trade Honors' }).waitFor()
      await p.getByRole('button', { name: 'Close' }).tap()
      assert.equal(await p.locator('.goods-card[data-selected]').count(), 1)
      assert.equal(await p.locator('.crate-label [aria-pressed=true]').innerText(), 'Tea')
      await p.getByRole('button', { name: 'Trade Ledger', exact: true }).tap()
      await p.locator('.ledger-list button').first().tap()
      await p.getByRole('button', { name: 'Close' }).tap()
      assert.equal(await p.locator('.goods-card[data-selected]').count(), 1)
      assert.equal(await p.locator('.crate-label [aria-pressed=true]').innerText(), 'Tea')
    }
    assert.equal(await first.locator('.phase h1').innerText(), 'Declaration Phase')
    assert.equal(await first.locator('.manifest').count(), 0)
    await confirm.tap()
    await p.locator('.crate-notice + .personal').waitFor()
    assert.equal(await p.locator('.declarations > [role=status]').count(), 0)
    assert.ok(await p.locator('.crate-notice').evaluate(el => {
      const style = getComputedStyle(el)
      const size = parseFloat(style.fontSize)
      return size > 20 && style.backgroundImage !== 'none' && el.offsetHeight >= 5.5 * size
    }))
    assert.ok(await p.locator('.ledger-trigger').isDisabled())
    if (i < merchants.length - 1) assert.equal(await p.locator('.inspection-actions').count(), 0)
    assert.equal(await p.locator('.personal h2').first().textContent(), names[pages.indexOf(p)] + '’s Declaration')
    assert.equal(await p.locator('.declared-good img').getAttribute('alt'), 'Tea')
    assert.equal(await p.locator('.declared-good b').innerText(), '×1')
    if (exchanges.includes(p)) {
      assert.equal(await p.locator('.discard-stacks img').getAttribute('alt'), discard)
      assert.equal(await p.locator('.discard-stacks b').innerText(), '×1')
    } else {
      assert.equal(await p.locator('.personal p').innerText(), 'Kept all')
    }
  }
  for (const p of pages) {
    await p.getByRole('heading', { name: 'Inspection Phase' }).waitFor()
    assert.equal(await p.getByText('All merchants have declared their goods.').count(),
      merchants.includes(p) ? 0 : 1)
    await checkType(p, '.phase-message, .manifest, .stock-card b, .assignment')
    assert.equal(await p.locator('.manifest').count(), merchants.includes(p) ? 1 : merchants.length)
    if (merchants.includes(p)) assert.equal(await p.locator('.claim-line').count(), 0)
    assert.equal(await p.locator('.crate-notice').count(), Number(merchants.includes(p)))
    assert.ok(await p.getByRole('button', { name: 'Trade Honors' }).isEnabled())
    assert.equal(await p.locator('.claim-line + p').count(), merchants.includes(p) ? 0 : merchants.length)
    assert.equal(await p.locator('.ledger-trigger').isDisabled(), merchants.includes(p))
    assert.deepEqual(await p.locator('.inspection-actions button').allTextContents(),
      merchants.includes(p) ? ['Pass', 'Take a Look-see', 'Bribe'] : [])
    if (!merchants.includes(p)) {
      assert.equal(await p.locator('.inspection-mark:empty').count(), merchants.length)
      const typography = el => {
        const { fontFamily, fontWeight, fontSize, lineHeight } = getComputedStyle(el)
        return [fontFamily, fontWeight, fontSize, lineHeight]
      }
      assert.deepEqual(await p.locator('.assignment').evaluate(typography),
        await p.locator('.round-action-space [role=status]').evaluate(typography))
    }
    assert.equal(await p.locator('.manifest small').count(), merchants.includes(p) ? 0 : 2)
  }
  // Tall guest phones have no admin footer to keep space below the crate.
  const guest = merchants.find(p => p !== host)
  await guest.setViewportSize({ width: 490, height: 1053 })
  assert.ok(await guest.locator('.declarations').evaluate(el => {
    const header = document.querySelector('.round-info').getBoundingClientRect()
    const box = el.getBoundingClientRect()
    return box.top - header.bottom > 40 && innerHeight - box.bottom > 40
  }))
  await guest.setViewportSize({ width: sizes[pages.indexOf(guest)][0], height: sizes[pages.indexOf(guest)][1] })
  const inspected = merchants[0]
  const sibling = merchants.find((p, i) => i && inspectors[i] === inspectors[0])
  const independent = merchants.find((p, i) => inspectors[i] !== inspectors[0])
  const choose = (p, name) => p.getByRole('button', { name, exact: true }).tap()
  // Open competing prompts. Only a confirmed choice reserves the assigned official.
  await choose(sibling, 'Pass')
  await choose(inspected, 'Take a Look-see')
  await choose(inspected, 'Yes')
  const reveal = inspected.locator('.crate-reveal')
  await inspected.locator('.crate-reveal[data-stage=playing]').waitFor()
  // Refresh in the middle of the reveal. A restored phone must never replay it.
  await inspected.reload()
  await reveal.waitFor()
  assert.equal(await reveal.getAttribute('data-stage'), 'complete')
  const verdict = inspected.locator('.verdict[open]')
  await verdict.waitFor()
  const honest = after[pages.indexOf(inspected)][0] === 'Tea'
  assert.equal(await verdict.locator('h2').textContent(), honest ? 'Honestly!' : 'Caught!')
  const demand = await verdict.locator('#verdict-demand').textContent()
  await choose(inspected, 'Back')
  assert.equal(await reveal.locator('.reveal-back').count(), 0)
  assert.equal(await reveal.locator('.reveal-face').getAttribute('alt'), after[pages.indexOf(inspected)][0])
  for (const p of pages.filter(p => p !== inspected)) assert.equal(await p.locator('.crate-reveal, .verdict').count(), 0)
  await sibling.locator('.inspection-busy').waitFor()
  await sibling.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await sibling.locator('.inspection-actions button:disabled').count(), 3)
  assert.ok(await sibling.locator('.ledger-trigger').isDisabled())
  assert.ok(await inspected.locator('.ledger-trigger').isEnabled())
  await choose(inspected, 'Trade Ledger')
  await inspected.locator('.ledger-list').waitFor()
  await choose(inspected, 'Close')
  const fourth = merchants.find(p => ![inspected, sibling, independent].includes(p))
  await choose(independent, 'Pass')
  await choose(independent, 'Yes')
  await independent.locator('.crate-return[open]').waitFor()
  await independent.reload()
  await independent.locator('.crate-return[open]').waitFor()
  await fourth.locator('.inspection-busy').waitFor()
  for (const p of inspectorsAtTable) assert.equal(await p.locator('.inspection-mark:empty').count(), 4)
  await choose(independent, 'Confirm')
  await independent.getByText('3 inspections remaining').waitFor()
  assert.ok(await independent.locator('.ledger-trigger').isEnabled())
  assert.equal(await independent.locator('.net-silver').textContent(), '0 silver')
  const stock = independent.locator('.net-goods .stock-card')
  assert.equal(await stock.locator('b').innerText(), '+1')
  const actual = await stock.locator('img').getAttribute('alt')
  await independent.reload()
  await independent.getByText('3 inspections remaining').waitFor()
  assert.equal(await stock.locator('b').innerText(), '+1')
  assert.equal(await stock.locator('img').getAttribute('alt'), actual)
  assert.equal(await independent.locator('.report-entry').count(), 1)
  await choose(fourth, 'Bribe')
  await choose(fourth, 'Yes')
  for (let visit = 0; visit < 2; visit++) {
    if (visit) await fourth.reload()
    await fourth.getByRole('button', { name: 'Settle Bribe' }).waitFor()
    assert.ok(await fourth.locator('.ledger-trigger').isDisabled())
    assert.equal(await fourth.locator('.payment-good').count(), 0)
    await choose(fourth, 'Settle Bribe')
    const admitted = fourth.locator('.payment-good')
    assert.equal(await admitted.locator('b').innerText(), '×1')
    assert.equal(await admitted.locator('img').getAttribute('alt'), after[pages.indexOf(fourth)][0])
    assert.equal(await fourth.getByLabel('Silver', { exact: true }).inputValue(), '')
    await fourth.getByLabel('Silver', { exact: true }).fill('3')
  }
  const recipient = inspectorsAtTable.find(p => p !== pages[names.indexOf(inspectors[0])])
  await choose(fourth, 'Warehouse Inspection')
  await choose(fourth, 'Reveal Warehouse')
  const warehousePopup = recipient.locator('.shared-stock[open]')
  await warehousePopup.waitFor()
  assert.equal(await warehousePopup.locator('img').getAttribute('alt'), after[pages.indexOf(fourth)][0])
  for (const other of pages.filter(p => p !== recipient)) assert.equal(await other.locator('.shared-stock').count(), 0)
  await recipient.reload()
  await warehousePopup.waitFor()
  await choose(recipient, 'Close')
  await fourth.getByRole('button', { name: 'Warehouse Inspection' }).waitFor()
  assert.equal(await fourth.getByLabel('Silver', { exact: true }).inputValue(), '3')
  await recipient.reload()
  await recipient.locator('.assignment').waitFor()
  assert.equal(await recipient.locator('.shared-stock').count(), 0)
  assert.equal(await reveal.getAttribute('data-stage'), 'complete')
  assert.equal(await reveal.locator('.reveal-claim strong').innerText(), '1 Tea')
  await choose(inspected, 'View Result')
  assert.equal(await verdict.locator('#verdict-demand').textContent(), demand)
  await choose(inspected, 'Back')
  assert.equal(await reveal.locator('.reveal-face').getAttribute('alt'), after[pages.indexOf(inspected)][0])
  assert.equal(await inspected.locator('.inspection-actions, .crate-notice, .claim-line').count(), 0)
  assert.ok(await inspected.locator('.ledger-trigger').isEnabled())
  await sibling.reload()
  await sibling.locator('.inspection-busy').waitFor()
  assert.equal(await sibling.locator('.inspection-actions button:disabled').count(), 3)
  for (const p of inspectorsAtTable) {
    assert.equal(await p.locator('.inspection-mark:empty').count(), 3)
    assert.equal(await p.locator('.inspection-mark img').count(), 1)
  }
  // The official stays reserved until handoff, including across a refresh after payment.
  const assigned = pages[names.indexOf(inspectors[0])]
  const delta = honest ? 2 : ['Silk', 'Camphor', 'Porcelain'].includes(after[pages.indexOf(inspected)][0]) ? -2 : -4
  const checkCoins = async () => {
    for (const p of pages) {
      const change = p === inspected ? delta : p === assigned ? -delta : 0
      assert.equal(await p.locator('.purse strong').textContent(), (50 + change) + ' silver')
    }
  }
  await choose(inspected, 'View Result')
  await choose(inspected, 'Next')
  const prompt = inspected.locator('.crate-return[open]')
  await prompt.waitFor()
  await inspected.reload()
  await prompt.waitFor()
  await checkCoins()
  assert.equal(await inspected.locator('.verdict').count(), 0)
  assert.equal(await sibling.locator('.inspection-actions button:disabled').count(), 3)
  assert.equal(await assigned.locator('.inspection-mark img').count(), 1)
  await choose(inspected, 'Confirm')
  await inspected.getByText('2 inspections remaining').waitFor()
  await sibling.locator('.inspection-actions button:enabled').first().waitFor()
  for (const p of inspectorsAtTable) assert.equal(await p.locator('.inspection-mark img').count(), 2)
  for (const p of inspectorsAtTable) {
    const outcome = p.locator('.action-details').filter({ hasText: 'Inspected' })
    await outcome.waitFor()
    assert.equal(await outcome.locator('.gain,.loss').textContent(), (honest ? '−' : '+') + Math.abs(delta) + ' silver')
    assert.equal(await p.locator('.net-silver').count(), 0)
  }
  const own = inspected.locator('.report-entry').first()
  const line = honest ? '+2 silver' : '−' + Math.abs(delta) + ' silver'
  assert.equal(await own.locator('.net-silver').textContent(), line)
  await inspected.reload()
  await inspected.getByText('2 inspections remaining').waitFor()
  assert.equal(await own.locator('.net-silver').textContent(), line)
  await checkCoins()
  await choose(fourth, 'Pay Bribe')
  await choose(fourth, 'Confirm Payment')
  await fourth.getByText('1 inspection remaining').waitFor()
  await fourth.reload()
  await fourth.getByText('1 inspection remaining').waitFor()
  const paidOfficial = inspectorsAtTable.find(p => p !== assigned)
  assert.equal(await paidOfficial.locator('.report-line').filter({ hasText: 'Paid Bribe' }).locator('.gain').textContent(), '+3 silver')
  assert.equal(await fourth.locator('.purse strong').textContent(), '47 silver')
  assert.equal(await paidOfficial.locator('.purse strong').textContent(), '53 silver')
  assert.equal(await fourth.locator('.report-entry').first().locator('.net-goods b').textContent(), '+1')
  assert.equal(await fourth.locator('.bribe-form, .crate-return').count(), 0)
  for (const p of inspectorsAtTable) assert.equal(await p.locator('.inspection-mark img').count(), 3)
  await choose(sibling, 'Pass')
  await choose(sibling, 'Yes')
  await sibling.locator('.crate-return[open]').waitFor()
  for (const p of pages) assert.equal(await p.locator('.round').textContent(), 'Round 1 / 9')
  // Passing the last crate must not displace cards on other phones.
  const watched = [independent, recipient]
  for (const p of watched) await p.setViewportSize({ width: 490, height: 1053 })
  const positions = () => Promise.all(watched.map(p =>
    p.locator('.report-copy, .manifest').first().evaluate(el => el.getBoundingClientRect().top + scrollY)))
  const beforeCompletion = await positions()
  await choose(sibling, 'Confirm')
  await Promise.all(pages.map(p => p.getByRole('heading', { name: 'Round Complete' }).waitFor()))
  assert.deepEqual(await positions(), beforeCompletion)
  for (const p of merchants) {
    assert.equal(await p.locator('.report-entry').count(), 6)
    assert.equal(await p.locator('.report-entry bdi').first().textContent(), names[pages.indexOf(p)])
    assert.equal(await p.locator('.report-you').count(), 1)
    assert.equal(await p.locator('.action-details').count(), 4)
    assert.equal(await p.locator('.net-silver').count(), 6)
  }
  const snapshot = await fourth.locator('.report-scroll').textContent()
  const balances = await Promise.all(pages.map(p => p.locator('.purse strong').textContent()))
  await Promise.all(pages.map(watchDeal))
  await choose(sibling, 'Advance to next round')
  await sibling.getByRole('heading', { name: 'Discard Phase' }).waitFor()
  await fourth.reload()
  await fourth.getByRole('heading', { name: 'Round Complete' }).waitFor()
  assert.equal(await fourth.locator('.report-scroll').textContent(), snapshot)
  await watchDeal(fourth)
  await Promise.all(pages.filter(p => p !== sibling).map(p => choose(p, 'Advance to next round')))
  await Promise.all(pages.map(p => p.getByRole('heading', { name: 'Discard Phase' }).waitFor()))
  for (const [i, p] of pages.entries()) {
    // Each merchant packed the first card. Both old officials kept all six.
    await checkDeal(p, merchants.includes(p) ? [5] : [])
    assert.equal(await p.locator('.round').textContent(), 'Round 2 / 9')
    assert.equal(await p.locator('.goods-card').count(), 6)
    assert.equal(await p.locator('.purse strong').textContent(), balances[i])
    assert.equal(await p.locator('.net-silver, .inspection-mark, .report-copy').count(), 0)
    assert.equal(await p.locator('.official bdi').count(), 2)
  }
  for (const p of inspectorsAtTable) await p.getByRole('button', { name: 'Keep All' }).waitFor()
  const refill = await hand(sibling)
  await sibling.reload()
  await sibling.getByRole('heading', { name: 'Discard Phase' }).waitFor()
  assert.equal(await sibling.locator('[data-flight]').count(), 0)
  assert.deepEqual(await hand(sibling), refill)
  assert.equal(await pages[1].getByRole('button', { name: 'Admin Menu' }).count(), 0)
  await choose(host, 'Admin Menu')
  const menu = host.locator('.host-options')
  assert.deepEqual(await menu.locator('button').allTextContents(), ['End Game', 'Close'])
  await choose(host, 'Close')
  await choose(host, 'Admin Menu')
  assert.equal(await host.locator('.host-options strong').textContent(), code)
  await choose(host, 'End Game')
  assert.equal(await menu.locator('p').textContent(), 'WARNING: This will end the current session and kick everyone back to the main menu. Are you sure?')
  assert.deepEqual(await menu.locator('button').allTextContents(), ['End Game for Everyone', 'Cancel'])
  await choose(host, 'Cancel')
  await choose(host, 'End Game')
  await choose(host, 'End Game for Everyone')
  await Promise.all(pages.map(p => p.getByRole('button', { name: 'Create room', exact: true }).waitFor()))
  console.log('Passed: six phones, concurrent officials, bribe, independent review, refill, reload and host cancellation.')
} finally {
  await browser?.close()
  await server.close()
}
