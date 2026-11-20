import { test, expect } from './helpers/fixtures'

// Minimal scaffold smoke test; full journey specs are J1-J7.
test.describe('staging smoke scaffold', () => {
  test('homepage loads', async ({ monitoredPage: page, axeCheck, snap }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.locator('body')).toBeVisible()
    await axeCheck('home')
    await snap('home')
  })
})
