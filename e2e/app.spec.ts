import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const env = { ...process.env, POLISTAR_DATA: process.env.POLISTAR_E2E_DATA, POLISTAR_PORT: '5298' }
const cli = (world: string, ...args: string[]) => execFileSync('node', ['cli/polistar.ts', ...args, '--world', world], { env, encoding: 'utf8' })

let n = 0
async function fresh(page: Page): Promise<string> {
  const name = `World ${test.info().workerIndex}-${++n}-${Date.now() % 1e6}`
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

test('build a small world by hand, and find it again after a reload', async ({ page }) => {
  await fresh(page)
  await add(page, 'empire', 'Verrin Compact', 300, 260)
  await add(page, 'planet', 'Kessra', 700, 260)

  // connect them by dragging from an edge dot
  await node(page, 'Verrin Compact').hover()
  const dot = await node(page, 'Verrin Compact').locator('.react-flow__handle-right').boundingBox()
  const to = await node(page, 'Kessra').boundingBox()
  await page.mouse.move(dot!.x + 6, dot!.y + 6)
  await page.mouse.down()
  await page.mouse.move(to!.x + 30, to!.y + 40, { steps: 8 })
  await page.mouse.move(to!.x + to!.width / 2, to!.y + 60, { steps: 4 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'rules', exact: true }).click()
  await expect(page.locator('.line-label')).toHaveText('rules')

  // a note
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add a sticky note' }).click()
  await page.getByRole('textbox', { name: 'Note' }).fill('Who holds the debt?')
  await page.locator('.react-flow__pane').click({ position: { x: 40, y: 300 } })
  await expect(page.locator('.note-text')).toHaveText('Who holds the debt?')

  // go inside, add something nested, come back out
  await node(page, 'Kessra').dblclick({ position: { x: 60, y: 50 } })
  await expect(page.locator('.crumbs')).toContainText('Kessra')
  await add(page, 'city', 'Low Harbour', 500, 300)
  await page.locator('.crumbs button').first().click()
  await expect(node(page, 'Kessra').locator('.ent-count')).toHaveText('1')

  await saved(page)
  await page.reload()
  await expect(node(page, 'Kessra')).toBeVisible()
  await expect(page.locator('.line-label')).toHaveText('rules')
  await expect(page.locator('.note-text')).toHaveText('Who holds the debt?')
})

test('drag a kit from the library, undo it, redo it', async ({ page }) => {
  await fresh(page)
  await page.getByRole('tab', { name: 'Library' }).click()
  await page.getByLabel('Search the library').fill('settled system')
  await page.locator('.asset').first().dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 500, y: 300 } })
  await expect(node(page, 'Settled system')).toBeVisible()
  await expect(node(page, 'Settled system').locator('.ent-count')).toHaveText('7')
  await page.locator('.react-flow__pane').click({ position: { x: 60, y: 60 } })
  await page.keyboard.press('Control+z')
  await expect(node(page, 'Settled system')).toHaveCount(0)
  await page.keyboard.press('Control+Shift+z')
  await expect(node(page, 'Settled system')).toBeVisible()
})

test('write a page with a link, and see it from the other side', async ({ page }) => {
  await fresh(page)
  await add(page, 'planet', 'Kessra', 300, 260)
  await add(page, 'character', 'Ona Tresk', 700, 260)
  await node(page, 'Ona Tresk').hover()
  await page.getByRole('button', { name: 'Open the page for Ona Tresk' }).click()
  const editor = page.locator('.ProseMirror')
  await editor.click()
  await page.keyboard.type('Born on @Kess')
  await page.keyboard.press('Enter')
  await page.keyboard.type(' in a dust storm.')
  await expect(editor).toContainText('Born on Kessra')
  await page.waitForTimeout(800)
  await saved(page)
  await page.reload()
  await page.getByRole('treeitem', { name: 'Kessra' }).click()
  await page.getByRole('button', { name: 'Page', exact: true }).click()
  await expect(page.locator('.main')).toContainText('Mentioned in')
  await page.locator('.main').getByText('Ona Tresk').click()
  await expect(page.locator('.ProseMirror')).toContainText('in a dust storm.')
})

test('Claude works on the open world: it shows up live, knows the selection, and can be undone', async ({ page }) => {
  const world = await fresh(page)
  await add(page, 'planet', 'Kessra', 400, 300)
  await saved(page)
  await node(page, 'Kessra').click({ position: { x: 60, y: 50 } })
  await expect(async () => expect(cli(world, 'status')).toContain('Kessra')).toPass()

  cli(world, 'add', 'empire', 'Hollow League', '--summary', 'Owns the lanes.')
  await expect(node(page, 'Hollow League')).toBeVisible()
  await expect(page.locator('.toast.claude')).toContainText('Hollow League')
  cli(world, 'add', 'moon', 'Little Kess', '--in', 'Kessra')
  await expect(node(page, 'Kessra').locator('.ent-count')).toHaveText('1')
  cli(world, 'goto', 'Little Kess')
  await expect(page.locator('.crumbs')).toContainText('Kessra')
  await expect(node(page, 'Little Kess')).toBeVisible()
  await page.locator('.toast.claude').getByRole('button', { name: 'Undo' }).last().click()
  await expect(node(page, 'Little Kess')).toHaveCount(0)
})

test('what you are typing survives Claude changing the same page', async ({ page }) => {
  const world = await fresh(page)
  await add(page, 'planet', 'Kessra', 400, 300)
  await saved(page)
  await page.getByRole('treeitem', { name: 'Kessra' }).click()
  await page.getByRole('button', { name: 'Page', exact: true }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('Mine')
  await page.waitForTimeout(900)
  await saved(page)
  cli(world, 'doc', 'Kessra', '--append', 'Added by Claude.')
  await expect(page.locator('.ProseMirror')).toContainText('Added by Claude.')
  await expect(page.locator('.ProseMirror')).toContainText('Mine')
})

test('a frame carries what is inside it; Delete goes to the trash and back', async ({ page }) => {
  await fresh(page)
  await page.getByRole('button', { name: 'Add a frame' }).click()
  await page.getByRole('textbox', { name: 'Frame title' }).fill('Act one')
  await page.keyboard.press('Enter')
  await expect(page.locator('.frame-title')).toHaveText('Act one')
  await page.keyboard.press('Escape')
  const f = (await page.locator('.frame').boundingBox())!
  const main = (await page.locator('.main').boundingBox())!
  await add(page, 'planet', 'Kessra', f.x - main.x + f.width / 2, f.y - main.y + f.height / 2)
  await page.locator('.react-flow__pane').click({ position: { x: 30, y: 30 } })
  const before = (await node(page, 'Kessra').boundingBox())!
  const t = (await page.locator('.frame-title').boundingBox())!
  await page.mouse.move(t.x + 20, t.y + 10)
  await page.mouse.down()
  await page.mouse.move(t.x + 120, t.y + 70, { steps: 8 })
  await page.mouse.up()
  const after = (await node(page, 'Kessra').boundingBox())!
  expect(after.x - before.x).toBeGreaterThan(80)
  expect(after.y - before.y).toBeGreaterThan(45)

  await node(page, 'Kessra').click({ position: { x: 60, y: 50 } })
  await page.keyboard.press('Delete')
  await expect(node(page, 'Kessra')).toHaveCount(0)
  await page.getByRole('button', { name: 'Trash' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Restore/ }).click()
  await page.keyboard.press('Escape')
  await expect(node(page, 'Kessra')).toBeVisible()
})

test('find, timeline, loose ends', async ({ page }) => {
  const world = await fresh(page)
  await add(page, 'planet', 'Kessra', 400, 300)
  await saved(page)
  cli(world, 'add', 'event', 'Debt Riots', '--start', '212')
  cli(world, 'add', 'character', 'Ona Tresk', '--start', '230')
  cli(world, 'relate', 'Debt Riots', 'involves', 'Ona Tresk')
  await expect(page.locator('.badge')).toHaveText('1')
  await page.getByRole('button', { name: /Loose ends/ }).click()
  await expect(page.locator('.main')).toContainText('Ona Tresk takes part in Debt Riots')
  await page.getByRole('button', { name: 'Timeline' }).click()
  await expect(page.locator('.main').getByText('Debt Riots').first()).toBeVisible()
  await page.keyboard.press('Control+k')
  await page.keyboard.type('kess')
  await page.keyboard.press('Enter')
  await expect(node(page, 'Kessra')).toBeVisible()
})

test('drag the board while Ctrl is still down, and Ctrl-click still picks several', async ({ page }) => {
  await fresh(page)
  await add(page, 'planet', 'Kessra', 250, 250)
  await add(page, 'planet', 'Vey', 550, 250)
  const view = () => page.locator('.react-flow__viewport').evaluate((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { x: m.e, y: m.f, zoom: m.a } })
  const pane = (await page.locator('.react-flow__pane').boundingBox())!
  const x = pane.x + 400, y = pane.y + 480
  await page.mouse.move(x, y)
  await page.keyboard.down('Control')
  const start = await view()
  await page.mouse.wheel(0, -60)
  await expect.poll(async () => (await view()).zoom).toBeGreaterThan(start.zoom)
  const zoomed = await view()
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => Math.round((await view()).x - zoomed.x)).toBeGreaterThan(40)
  expect((await view()).zoom).toBe(zoomed.zoom)
  await page.keyboard.up('Control')
  await page.keyboard.press('Escape')
  await expect(page.locator('.react-flow__node.selected')).toHaveCount(0)
  await page.keyboard.down('Control')
  await node(page, 'Kessra').click()
  await node(page, 'Vey').click()
  await page.keyboard.up('Control')
  await expect(page.locator('.react-flow__node.selected')).toHaveCount(2)
})
