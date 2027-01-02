import assert from 'node:assert/strict'

export async function checkInvites(browser, url) {
  const phone = () => browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  const host = await phone()
  const guest = await phone()
  const tap = (page, name) => page.getByRole('button', { name, exact: true }).tap()
  // Simulate the OS boundary only. Real lobby, browser storage and Socket.IO.
  await host.addInitScript(() => {
    Object.defineProperties(navigator, {
      canShare: { value: () => true },
      share: { configurable: true, value: async data => {
        if (window.cancelShare) throw new DOMException('Cancelled', 'AbortError')
        window.shared = data
      } },
      clipboard: { value: { writeText: async value => {
        if (window.denyCopy) throw new Error('Denied')
        window.copied = value
      } } },
    })
  })
  await host.goto(url + '/?unrelated=value#fragment')
  await host.getByLabel('Host Name').fill('Andy')
  await tap(host, 'Create room')
  const code = await host.locator('.room strong').innerText()
  await tap(host, 'Share Invite')
  const data = await host.evaluate(() => window.shared)
  assert.equal(data.title, 'Mandarin Magistrate')
  const link = new URL(data.url)
  assert.equal(link.origin, url)
  assert.equal(link.pathname, '/')
  assert.equal(link.hash, '')
  assert.match(link.search, new RegExp('^\\?join=' + code + '-[a-f0-9]{12}$'))
  await host.evaluate(() => { window.cancelShare = true })
  await tap(host, 'Share Invite')
  assert.equal(await host.evaluate(() => window.copied), undefined)
  await host.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined }) })
  await host.getByLabel('Table size').selectOption('4')
  await tap(host, 'Copy Invite Link')
  assert.equal(await host.evaluate(() => window.copied), link.href)
  await host.evaluate(() => { window.denyCopy = true })
  await tap(host, 'Link Copied')
  assert.equal(await host.locator('.room-invite input').inputValue(), link.href)
  assert.ok(await host.evaluate(() => document.querySelector('section').scrollWidth <= document.querySelector('section').clientWidth))

  await guest.goto(link.href)
  assert.equal(await guest.getByLabel('Room Code').inputValue(), code)
  assert.equal(await guest.getByLabel('Your Name').inputValue(), '')
  await guest.getByLabel('Your Name').fill('Lin')
  await tap(guest, 'Join room')
  await host.getByText('2/4 seats filled').waitFor()
  await guest.waitForURL(url + '/')
  await guest.reload()
  await guest.getByText('2/4 seats filled').waitFor()
  assert.equal(await guest.locator('.room-invite').count(), 0)
  host.once('dialog', dialog => dialog.accept())
  await tap(host, 'Cancel Lobby')
  await guest.getByText('The host cancelled the lobby.').waitFor()
  await guest.goto(link.href)
  await guest.getByLabel('Your Name').fill('Lin')
  await tap(guest, 'Join room')
  await guest.getByText(/invite has expired/).waitFor()
  await guest.goto(url + '/?join=bad')
  await guest.getByText(/Invalid invite/).waitFor()
  await tap(guest, 'Create a room instead')
  assert.equal(guest.url(), url + '/')
  await Promise.all([guest.close(), host.close()])
  console.log('Passed sharing, cancellation, clipboard fallback, invite join, reload and stale links.')
}
