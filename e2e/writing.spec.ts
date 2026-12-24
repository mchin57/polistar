import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const env = { ...process.env, POLISTAR_DATA: process.env.POLISTAR_E2E_DATA, POLISTAR_PORT: '5298' }
const cli = (world: string, ...args: string[]) => execFileSync('node', ['cli/polistar.ts', ...args, '--world', world], { env, encoding: 'utf8' })
let n = 0
async function fresh(page: Page): Promise<string> {
  const name = `Writing ${test.info().workerIndex}-${++n}-${Date.now() % 1e6}`
  await page.goto('/')
  await page.getByPlaceholder('Name it').fill(name)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByText('An empty universe')).toBeVisible()
  return name
}
const saved = async (page: Page) => { await page.waitForTimeout(800); await expect(page.locator('.save')).toHaveText('Saved') }
const doc = (page: Page, name: string) => page.getByRole('tree', { name: 'Documents' }).getByRole('treeitem', { name })
const node = (page: Page, text: string) => page.locator('.react-flow__node', { hasText: text })
const crumb = (page: Page) => page.locator('.crumbs [aria-current=page]')

test('write a book: chapters, subchapters, order, and the jump to the map', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'planet', 'Kessra')
  await page.getByRole('treeitem', { name: 'Kessra' }).click()
  await page.getByRole('tab', { name: 'Documents' }).click()
  await page.getByRole('button', { name: 'New book' }).click()
  await page.keyboard.type('Ashfall')
  await page.keyboard.press('Enter')

  // A chapter made while on Kessra lives on Kessra, and its name is ready to type.
  await doc(page, 'Book: Ashfall').hover()
  await page.getByRole('button', { name: 'Add a chapter to Ashfall' }).click()
  await expect(page.locator('.doc-name')).toBeFocused()
  await page.keyboard.type('Landfall')
  await page.keyboard.press('Enter')
  await expect(doc(page, 'Chapter: Landfall')).toBeVisible()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('The ship came down at noon.')
  await doc(page, 'Book: Ashfall').hover()
  await page.getByRole('button', { name: 'Add a chapter to Ashfall' }).click()
  await expect(page.locator('.doc-name')).toHaveValue('Chapter 2')
  await doc(page, 'Chapter: Chapter 2').hover()
  await page.getByRole('button', { name: 'Add a subchapter to Chapter 2' }).click()
  await expect(doc(page, 'Subchapter: Subchapter 1')).toBeVisible()
  await saved(page)

  await doc(page, 'Chapter: Chapter 2').dragTo(doc(page, 'Chapter: Landfall'), { targetPosition: { x: 60, y: 3 } })
  await expect.poll(() => cli(world, 'books').replace(/ e-\w+.*/g, '')).toContain('  Chapter 2 [chapter]\n    Subchapter 1 [subchapter]\n  Landfall [chapter]')

  // Sections: made from the menu, filled by dragging.
  await doc(page, 'Book: Ashfall').click({ button: 'right' })
  await page.getByRole('button', { name: 'Add a section' }).click()
  await page.keyboard.type('Part one')
  await page.keyboard.press('Enter')
  await doc(page, 'Chapter: Landfall').dragTo(doc(page, 'Section: Part one'))
  await expect(doc(page, 'Chapter: Landfall')).toHaveAttribute('aria-level', '3')

  await page.getByRole('button', { name: world }).first().click()
  await expect(crumb(page)).toHaveText(world)
  await doc(page, 'Chapter: Landfall').click({ button: 'right' })
  await page.getByRole('button', { name: 'Show on the map' }).click()
  await expect(crumb(page)).toHaveText('Kessra')
  await expect(node(page, 'Landfall')).toHaveClass(/selected/)
  await page.reload()
  await page.getByRole('tab', { name: 'Documents' }).click()
  await doc(page, 'Chapter: Landfall').click()
  await expect(page.locator('.ProseMirror')).toHaveText('The ship came down at noon.')
})

test('font, size and underline stay after a reload, in every mix', async ({ page }) => {
  const world = await fresh(page)
  await page.getByRole('tab', { name: 'Documents' }).click()
  await page.getByRole('button', { name: 'New document' }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('Plain words ')
  await page.getByLabel('Font', { exact: true }).selectOption('Georgia')
  await page.getByLabel('Font size').selectOption('18')
  await page.keyboard.type('big ')
  await page.keyboard.press('Control+b')
  await page.keyboard.type('bold ')
  await page.keyboard.press('Control+u')
  await page.keyboard.type('under')
  await page.keyboard.press('Control+b')
  await page.keyboard.type('line')
  const look = () => page.locator('.ProseMirror p').first().evaluate((p) => {
    const out: string[] = []
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement!, c = getComputedStyle(el)
      out.push([walk.currentNode.textContent, c.fontFamily.split(',')[0], c.fontSize, Number(c.fontWeight) > 500 ? 'b' : '', el.closest('u') ? 'u' : ''].join('|'))
    }
    return out
  })
  const before = await look()
  expect(before).toEqual(['Plain words |"Literata Variable"|17.3333px||', 'big |Georgia|24px||', 'bold |Georgia|24px|b|', 'under|Georgia|24px|b|u', 'line|Georgia|24px||u'])
  await saved(page)
  await page.reload()
  await page.getByRole('tab', { name: 'Documents' }).click()
  await doc(page, 'Untitled document').click()
  await expect.poll(look).toEqual(before)
  expect(cli(world, 'doc', 'Untitled document')).toContain('font-family: Georgia; font-size: 18pt')
  // Back to normal leaves no trace in the file.
  await page.locator('.ProseMirror').click()
  await page.keyboard.press('Control+a')
  await page.getByLabel('Font', { exact: true }).selectOption('')
  await page.getByLabel('Font size').selectOption('')
  await saved(page)
  expect(cli(world, 'doc', 'Untitled document')).not.toContain('<span')
})

test('link a word, follow it with the document kept beside, and go back', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'system', 'Tessaly')
  cli(world, 'add', 'planet', 'Kessra', '--in', 'Tessaly')
  cli(world, 'add', 'moon', 'Little Kess', '--in', 'Kessra')
  await page.getByRole('tab', { name: 'Documents' }).click()
  await page.getByRole('button', { name: 'New document' }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('We landed on the red one.')
  await page.locator('.ProseMirror').evaluate((el) => {
    const t = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!, at = t.textContent!.indexOf('red one')
    getSelection()!.setBaseAndExtent(t, at, t, at + 7)
  })
  await page.locator('.doc-bubble').getByRole('button', { name: 'Link' }).click()
  await page.getByRole('textbox', { name: 'Link to' }).fill('kess')
  await page.getByRole('option', { name: /^Kessra/ }).click()
  await expect(page.locator('.ProseMirror a')).toHaveText('red one')
  await saved(page)

  // Tests share one server and so one record of what is on screen: ask what this page told it.
  const told = page.waitForRequest((r) => r.url().endsWith('/api/view') && /"docked":"e-/.test(r.postData() ?? ''))
  await page.locator('.ProseMirror a').click()
  await expect(crumb(page)).toHaveText('Kessra')
  await expect(node(page, 'Little Kess')).toBeVisible()
  await told
  const dock = page.locator('.dock')
  await expect(dock.locator('.ProseMirror')).toContainText('We landed on the red one.')

  // It is still a real editor, and stays while moving around.
  await dock.locator('.ProseMirror').click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' Then it rained.')
  await saved(page)
  await node(page, 'Little Kess').dblclick()
  await expect(crumb(page)).toHaveText('Little Kess')
  await expect(dock.locator('.ProseMirror')).toContainText('Then it rained.')

  // Back is about places, not changes.
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(crumb(page)).toHaveText('Kessra')
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(crumb(page)).toHaveText('Untitled document')
  await expect(page.locator('.dock')).toHaveCount(0)
  await expect(page.locator('.main .ProseMirror')).toContainText('Then it rained.')
  await page.getByRole('button', { name: 'Forward', exact: true }).click()
  await expect(crumb(page)).toHaveText('Kessra')
})

test('links can go to a web address, and be removed', async ({ page }) => {
  await fresh(page)
  await page.getByRole('tab', { name: 'Documents' }).click()
  await page.getByRole('button', { name: 'New document' }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('source')
  await page.getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name: 'Link' }).click()
  await page.getByRole('textbox', { name: 'Link to' }).fill('example.com/a')
  await page.keyboard.press('Enter')
  await expect(page.locator('.ProseMirror a')).toHaveAttribute('href', 'https://example.com/a')
  await page.getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name: 'Link' }).click()
  await page.getByRole('button', { name: 'Remove link' }).click()
  await expect(page.locator('.ProseMirror a')).toHaveCount(0)
})

test('my own assets: from a thing, and from a picture, used in another world', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'planet', 'Zephyrine', '--summary', 'Mine.')
  cli(world, 'add', 'moon', 'Zephlet', '--in', 'Zephyrine')
  await node(page, 'Zephyrine').click({ position: { x: 60, y: 50 } })
  await page.getByRole('button', { name: 'Save to Library' }).click()
  await expect(page.locator('.toast', { hasText: 'Saved Zephyrine' })).toBeVisible()
  await page.getByRole('button', { name: 'All worlds' }).click()

  await fresh(page)
  await page.getByRole('tab', { name: 'Library' }).click()
  await page.locator('.asset', { hasText: 'Zephyrine' }).dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 400, y: 300 } })
  await expect(node(page, 'Zephyrine').locator('.ent-count')).toHaveText('1')

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64')
  await page.getByLabel('Pictures for my assets').setInputFiles({ name: 'storm_gull.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByLabel('Name of picture 1')).toHaveValue('storm gull')
  await page.getByLabel('What is it?').selectOption('ship')
  await page.locator('.mine-form').getByRole('button', { name: 'Add', exact: true }).click()
  await page.locator('.asset', { hasText: 'storm gull' }).click()
  await expect(node(page, 'storm gull').locator('img')).toHaveJSProperty('naturalWidth', 1)
  await page.locator('.asset', { hasText: 'storm gull' }).click({ button: 'right' })
  await page.getByRole('button', { name: 'Remove from My assets' }).click()
  await expect(page.locator('.asset', { hasText: 'storm gull' })).toHaveCount(0)
  await expect(node(page, 'storm gull')).toBeVisible()
})

test('a very long chapter stays quick to type in, and keeps its place beside the map', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'planet', 'Kessra')
  const id = /\((e-[^)]+)\)/.exec(cli(world, 'show', 'Kessra'))![1]
  const words = 'The river ran backwards that year and nobody in the harbour would say so aloud, although the glasses slid. '
  const text = Array.from({ length: 300 }, (_, i) => `Paragraph ${i}. ${words.repeat(5)}${i === 200 ? `They saw [Kessra](world:${id}).` : ''}`).join('\n\n')
  execFileSync('node', ['cli/polistar.ts', 'add', 'chapter', 'Long one', '--doc-file', '-', '--world', world], { env, input: text })
  await page.getByRole('tab', { name: 'Documents' }).click()
  await doc(page, 'Long one').click()
  await expect(page.locator('.ProseMirror')).toContainText('Paragraph 299')
  await page.locator('.ProseMirror p').first().click()
  const cost = await page.evaluate(async () => {
    const times: number[] = []
    for (let i = 0; i < 40; i++) {
      const t = performance.now()
      document.execCommand('insertText', false, 'x')
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
      times.push(performance.now() - t)
    }
    return times.sort((a, b) => a - b)[20]
  })
  console.log(`typing in ${Math.round(text.split(' ').length / 1000)}k words: ${cost.toFixed(1)} ms per letter`)
  expect(cost).toBeLessThan(60)
  await saved(page)
  const link = page.locator('.ProseMirror a')
  await link.scrollIntoViewIfNeeded()
  await link.click()
  await expect(crumb(page)).toHaveText('Kessra')
  await expect(page.locator('.dock .ProseMirror a')).toBeInViewport()
})

test('Ctrl+S saves the writing at once, not the web page, and typing goes on where it was', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'chapter', 'Keep')
  await page.getByRole('tab', { name: 'Documents' }).click()
  await doc(page, 'Keep').click()
  await page.locator('.ProseMirror').click()
  await page.evaluate(() => window.addEventListener('keydown', (e) => { if (e.key === 's') document.title = `stopped ${e.defaultPrevented}` }))
  await page.keyboard.type('One three')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
  const sent = page.waitForRequest((r) => r.url().endsWith('/ops'), { timeout: 400 })
  await page.keyboard.press('Control+s')
  await sent
  expect(await page.title()).toBe('stopped true')
  await page.keyboard.type('two ')
  await saved(page)
  expect(cli(world, 'show', 'Keep')).toContain('One two three')
})

test('a connection the browser cut comes back, with what was typed meanwhile', async ({ page }) => {
  const world = await fresh(page)
  cli(world, 'add', 'chapter', 'Cut off')
  await page.getByRole('tab', { name: 'Documents' }).click()
  await doc(page, 'Cut off').click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('Before.')
  await saved(page)
  // What the browser does to a page it saves to a file.
  await page.evaluate(() => window.stop())
  await expect(page.locator('.save')).toHaveText('Not connected')
  await page.keyboard.type(' During.')
  await page.waitForTimeout(800)
  await expect(page.locator('.save')).toHaveText('Saved')
  await page.keyboard.type(' After.')
  await saved(page)
  await page.keyboard.type(' End.')
  await saved(page)
  expect(cli(world, 'show', 'Cut off')).toContain('Before. During. After. End.')
  // And changes made elsewhere arrive again.
  cli(world, 'add', 'chapter', 'Newcomer')
  await expect(doc(page, 'Newcomer')).toBeVisible()
})

test('add a document from the board, by click and by typing', async ({ page }) => {
  await fresh(page)
  const menu = page.getByRole('dialog', { name: 'Add to this board' })
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await menu.getByRole('button', { name: 'Document', exact: true }).click()
  await expect(page.locator('.name-edit')).toBeFocused()
  await page.keyboard.type('Field notes')
  await page.keyboard.press('Enter')
  await expect(node(page, 'Field notes')).toBeVisible()

  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.keyboard.type('doc')
  await page.keyboard.press('Enter')
  await expect(page.locator('.name-edit')).toHaveValue('New document')
  await page.keyboard.type('Second')
  await page.keyboard.press('Enter')
  await expect(page.locator('.react-flow__node')).toHaveCount(2)

  // It opens for writing, and is listed with the other documents.
  await page.getByRole('button', { name: 'Open the page for Field notes' }).click()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('Dust again today.')
  await saved(page)
  await page.getByRole('tab', { name: 'Documents' }).click()
  await expect(doc(page, 'Document: Field notes')).toBeVisible()
  await expect(doc(page, 'Document: Second')).toBeVisible()
})
