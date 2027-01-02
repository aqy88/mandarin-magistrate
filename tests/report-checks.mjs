import assert from 'node:assert/strict'

export async function checkWaiting(p) {
  await p.getByText('Waiting for the magistrate to process all merchants...', { exact: true }).waitFor()
  assert.equal(await p.locator('.personal .declared-good').count(), 1)
  assert.equal(await p.locator('.report-copy, .inspection-actions, .next-round').count(), 0)
  assert.ok(await p.locator('.ledger-trigger').isEnabled())
}

// In a six-seat inspection sample, finish the other three crates before
// checking Andy's private net changes on his own phone.
export async function finishSample(page) {
  const tap = name => page.getByRole('button', { name, exact: true }).tap()
  for (const seat of [1, 2, 4, 0]) {
    if (seat) await checkWaiting(page)
    else await page.locator('.report-copy').waitFor()
    await tap('Back to developer room')
    await page.getByLabel('View as').selectOption(String(seat))
    await tap('Preview phone')
    if (seat) for (const action of ['Pass', 'Yes', 'Confirm']) await tap(action)
  }
  await page.locator('.report-copy').waitFor()
  return page.locator('.report-entry').first()
}
