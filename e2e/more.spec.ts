import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { deflateSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** A small valid PNG, w by h, one colour. */
function png(w: number, h: number): Buffer {
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1 } return ~c >>> 0 }
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4), e = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(td)); return Buffer.concat([l, td, e]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 120)])
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))])
}

let n = 0
const env = { ...process.env, POLISTAR_DATA: process.env.POLISTAR_E2E_DATA, POLISTAR_PORT: '5298' }
const cli = (world: string, ...args: string[]) => execFileSync('node', ['cli/polistar.ts', ...args, '--world', world], { env, encoding: 'utf8' })
async function fresh(page: Page): Promise<string> {
  const name = `More ${test.info().workerIndex}-${++n}-${Date.now() % 1e6}`
  await page.goto('/')
  await page.getByPlaceholder('Name it').fill(name)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByText('An empty universe')).toBeVisible()
  return name
}
const node = (page: Page, text: string) => page.locator('.react-flow__node', { hasText: text })
const saved = (page: Page) => expect(page.locator('.save')).toHaveText('Saved')
async function add(page: Page, type: string, name: string, x: number, y: number) {
  await page.locator('.react-flow__pane').dblclick({ position: { x, y } })
  await page.getByLabel('Filter types').fill(type)
  await page.keyboard.press('Enter')
  await page.locator('.name-edit').fill(name)
  await page.keyboard.press('Enter')
  await expect(node(page, name)).toBeVisible()
}

test('pictures: on the board, and as a map behind it', async ({ page }) => {
  await fresh(page)
  const file = { name: 'map.png', mimeType: 'image/png', buffer: png(300, 200) }
  let pick = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add a picture' }).click()
  await (await pick).setFiles(file)
  await expect(page.locator('.pic img')).toBeVisible()
  await page.getByRole('button', { name: 'Change the background' }).click()
  pick = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /Upload a map/ }).click()
  await (await pick).setFiles(file)
  await expect(page.locator('.board-map')).toBeVisible()
  await saved(page)
  await page.reload()
  await expect(page.locator('.board-map')).toBeVisible()
  expect(await page.locator('.board-map').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(300)
})

test('outline: nest by dragging, and drag onto a board for a shortcut', async ({ page }) => {
  await fresh(page)
  await add(page, 'system', 'Tessaly', 200, 250)
  await add(page, 'planet', 'Kessra', 500, 250)
  await add(page, 'ship', 'Slow Regret', 700, 450)
  await page.getByRole('treeitem', { name: 'Kessra' }).dragTo(page.getByRole('treeitem', { name: 'Tessaly' }))
  await expect(node(page, 'Kessra')).toHaveCount(0)
  await expect(node(page, 'Tessaly').locator('.ent-count')).toHaveText('1')
  await page.getByRole('treeitem', { name: 'Tessaly' }).click()
  await expect(node(page, 'Kessra')).toBeVisible()
  await page.getByRole('treeitem', { name: 'Slow Regret' }).dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 700, y: 550 } })
  await expect(node(page, 'Slow Regret').locator('.ent-away')).toBeVisible()
  // removing the shortcut leaves the ship alone
  await node(page, 'Slow Regret').click({ position: { x: 60, y: 50 } })
  await page.keyboard.press('Delete')
  await expect(node(page, 'Slow Regret')).toHaveCount(0)
  await expect(page.getByRole('treeitem', { name: 'Slow Regret' })).toBeVisible()
})

test('details: fields, status, tags and a connection made from the panel', async ({ page }) => {
  await fresh(page)
  await add(page, 'empire', 'Verrin Compact', 300, 260)
  await add(page, 'planet', 'Kessra', 600, 260)
  const side = page.getByRole('complementary', { name: 'Details' })
  await side.getByLabel('Climate').fill('Dust storms')
  await side.getByText('Canon', { exact: true }).click()
  await node(page, 'Verrin Compact').click({ position: { x: 60, y: 50 } })
  await expect(side.getByLabel('Ruler')).toBeVisible()
  await node(page, 'Kessra').click({ position: { x: 60, y: 50 } })
  await expect(side.getByLabel('Climate')).toHaveValue('Dust storms')
  await saved(page)
  await page.reload()
  await node(page, 'Kessra').click({ position: { x: 60, y: 50 } })
  await expect(side.getByLabel('Climate')).toHaveValue('Dust storms')
})

test('export a world and import it again', async ({ page }) => {
  const name = await fresh(page)
  await add(page, 'planet', 'Kessra', 400, 260)
  await saved(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  const wait = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Export' }).click()
  const file = await (await wait).path()
  expect(fs.statSync(file).size).toBeGreaterThan(300)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'All worlds' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'w.zip', mimeType: 'application/zip', buffer: fs.readFileSync(file) })
  await expect(node(page, 'Kessra')).toBeVisible()
  await page.getByRole('button', { name: 'All worlds' }).click()
  await expect(page.getByText(name)).toHaveCount(2)
})

test('the example world opens without errors in every view', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('/')
  await page.getByRole('button', { name: /example/ }).click()
  await expect(page.locator('.react-flow__node').first()).toBeVisible()
  await expect(page.locator('.badge')).toHaveText('2')
  for (const v of ['Timeline', 'Connections', 'Loose ends']) {
    await page.getByRole('button', { name: v }).first().click()
    await page.waitForTimeout(300)
  }
  expect(errors).toEqual([])
})

test('timeline: add an era from the empty page and from the strip, describe it, write its page', async ({ page }) => {
  const world = await fresh(page)
  const eras = () => cli(world, 'eras').trim().split('\n').map((x) => x.replace(/ {2}\S+$/, ''))
  await page.getByRole('button', { name: 'Timeline' }).click()
  await page.locator('.tl-start').getByRole('button', { name: 'Add era' }).click()
  const form = page.locator('.tl-form')
  await form.getByLabel('Name of the era').fill('The Crossing')
  await form.getByLabel('Starts').fill('100')
  await form.getByLabel('Ends').fill('50')
  await expect(form).toContainText('It has to end after it starts.')
  await expect(form.getByRole('button', { name: 'Add era' })).toBeDisabled()
  await form.getByLabel('Ends').fill('200')
  await page.keyboard.press('Enter')
  await expect(page.locator('.tl-era')).toHaveText(['The Crossing'])

  // The next one is offered where the last one ended.
  await page.locator('.tl-bar').getByRole('button', { name: 'Add era' }).click()
  await expect(form.getByLabel('Starts')).toHaveValue('200')
  await form.getByLabel('Name of the era').fill('The Quiet')
  await page.keyboard.press('Enter')
  await expect.poll(eras).toEqual(['The Crossing: 100 to 200', 'The Quiet: 200 to the next era'])

  await page.locator('.tl-head .tl-track').dblclick({ position: { x: 8, y: 10 } })
  await expect(page.getByRole('form', { name: 'Add era' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)

  // An era has details and a page, like anything else.
  const quiet = page.locator('.tl-era', { hasText: 'The Quiet' })
  await quiet.click()
  await page.getByPlaceholder('What is this time about?').fill('Grief')
  await page.keyboard.press('Tab')
  await expect.poll(() => cli(world, 'show', 'The Quiet')).toContain('Grief')
  await quiet.dblclick()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('Nobody spoke of it.')
  await expect.poll(() => cli(world, 'doc', 'The Quiet')).toContain('Nobody spoke of it.')
  cli(world, 'set', 'The Quiet', '--end', '260')
  await expect.poll(eras).toEqual(['The Crossing: 100 to 200', 'The Quiet: 200 to 260'])
})

test('timeline by place: the left side shows the whole tree', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'event', 'Rebellion', '--start', '100', '--end', '140')
  cli(world, 'add', 'event', 'Fight A', '--in', 'Rebellion')
  cli(world, 'add', 'event', 'Character B dies', '--in', 'Fight A', '--start', '112')
  cli(world, 'add', 'event', 'The truce', '--in', 'Rebellion', '--start', '130')
  cli(world, 'add', 'event', 'Lone comet', '--start', '90')
  await page.getByRole('button', { name: 'Timeline' }).click()
  await page.getByLabel('Lanes').selectOption('place')
  const lanes = page.locator('.tl-lane')
  await expect(lanes.locator('.tl-gutter')).toHaveText(['Rebellion', 'Fight A', 'Not inside anything'])
  await expect(lanes.nth(0).locator('.tl-item')).toHaveText(['Rebellion', 'The truce'])
  // Fight A has no year of its own, and still has its place in the tree.
  await expect(lanes.nth(1).locator('.tl-item')).toHaveText(['Character B dies'])
  await expect(lanes.nth(2).locator('.tl-item')).toHaveText(['Lone comet'])
  const x = (i: number) => lanes.nth(i).locator('.tl-gutter span').evaluate((e) => e.getBoundingClientRect().left)
  expect(await x(1)).toBeGreaterThan(await x(0))
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
})

test('an economy: from the Add menu, with its own details', async ({ page }) => {
  await fresh(page)
  await page.locator('.react-flow__pane').dblclick({ position: { x: 300, y: 250 } })
  await expect(page.getByRole('button', { name: 'Economy', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await add(page, 'econ', 'The Salt Exchange', 300, 250)
  await expect(page.getByLabel('Money', { exact: true })).toBeVisible()
  await saved(page)
  await page.reload()
  await expect(node(page, 'The Salt Exchange').locator('svg').first()).toBeVisible()
})
