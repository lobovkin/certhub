import { expect, test, type Page } from '@playwright/test'

const visible = (page: Page) => page.locator('.catalog tbody tr:visible')

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the whole list is there and the filters are not', async ({ page }) => {
    await page.goto('/')
    expect(await visible(page).count()).toBeGreaterThan(10)
    await expect(page.locator('.filters')).toBeHidden()
  })
})

test('search narrows the list and says how many are left', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Name or description').fill('posh-acme')
  await expect(visible(page)).toHaveCount(1)
  await expect(visible(page)).toContainText('Posh-ACME')
  await expect(page.locator('[aria-live]')).toHaveText('1 project')
})

test('a filter goes into the address, survives a reload and can be undone with Back', async ({ page }) => {
  await page.goto('/')
  const all = await visible(page).count()
  await page.getByLabel('Runs on').selectOption('Kubernetes')
  await expect(page).toHaveURL(/\?platform=Kubernetes$/)
  const some = await visible(page).count()
  expect(some).toBeGreaterThan(0)
  expect(some).toBeLessThan(all)
  await page.reload()
  await expect(visible(page)).toHaveCount(some)
  await expect(page.getByLabel('Runs on')).toHaveValue('Kubernetes')
  await page.goBack()
  await expect(visible(page)).toHaveCount(all)
  await expect(page.getByLabel('Runs on')).toHaveValue('')
})

test('an empty result offers a reset', async ({ page }) => {
  await page.goto('/?q=nosuchclient&kind=client')
  await expect(visible(page)).toHaveCount(0)
  await expect(page.locator('[aria-live]')).toHaveText('No projects match')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  expect(await visible(page).count()).toBeGreaterThan(10)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByLabel('Name or description')).toBeFocused()
})

test('an unknown value in the address does not empty the list', async ({ page }) => {
  await page.goto('/?platform=Amiga&sort=evil')
  expect(await visible(page).count()).toBeGreaterThan(10)
})

test('starts with the most stars and can be sorted by name', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('Sort by')).toHaveValue('stars')
  const read = (name: string) => visible(page).evaluateAll((rows, key) => rows.map(r => r.getAttribute(key) ?? ''), name)
  const stars = (await read('data-stars')).map(s => Number(s || -1))
  expect(stars).toEqual([...stars].sort((a, b) => b - a))
  await page.getByLabel('Sort by').selectOption('name')
  await expect(page).toHaveURL(/\?sort=name$/)
  const names = await read('data-name')
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
})

test('sorts by last activity, newest first', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Sort by').selectOption('activity')
  const dates = await visible(page).evaluateAll(rows => rows.map(r => r.getAttribute('data-activity') ?? ''))
  expect(dates).toEqual([...dates].sort().reverse())
})

test('filters work from the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Name or description').focus()
  await page.keyboard.type('caddy')
  await expect(page).toHaveURL(/q=caddy/)
  for (const label of ['Runs on', 'Type', 'Written in', 'Validation', 'Sort by']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('combobox', { name: label, exact: true })).toBeFocused()
  }
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/q=caddy/)
})

for (const path of ['/', '/clients/posh-acme/', '/libraries/', '/certificate-authorities/', '/inactive/', '/methodology/', '/about/', '/404.html']) {
  test(`${path} fits a phone and reports no errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', e => errors.push(e.message))
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto(path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
    expect(errors).toEqual([])
  })
}
