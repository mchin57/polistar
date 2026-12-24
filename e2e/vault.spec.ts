import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64')

test('import an Obsidian vault, correcting a guess on the way', async ({ page }) => {
  const name = `Vault ${Date.now() % 1e6}`
  const vault = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'polistar-vault-')), name)
  const put = (p: string, data: string | Buffer) => { fs.mkdirSync(path.dirname(path.join(vault, p)), { recursive: true }); fs.writeFileSync(path.join(vault, p), data) }
  put('Planets/Kessra.md', '![[red.png]]\n\nHome of [[Ines|the keeper]].\n\n> [!note] Tides\n> Twice a day.\n\n![[Law#Lamps]]')
  put('Characters/Ines.md', '---\nhome: "[[Kessra]]"\n---\nKeeps the lamp.')
  put('Loose/Law.md', '## Lamps\nNever let one go out.')
  put('Loose/Secret.md', 'Do not bring this.')
  put('img/red.png', PNG)
  put('img/notes.pdf', 'x')
  put('Plot.canvas', JSON.stringify({ nodes: [{ id: 'a', type: 'file', file: 'Planets/Kessra.md', x: 0, y: 0, width: 300, height: 300 }, { id: 'b', type: 'text', text: 'Who lit it?', x: 400, y: 0, width: 200, height: 100, color: '4' }], edges: [{ id: 'e', fromNode: 'b', toNode: 'a', label: 'asks' }] }))

  await page.goto('/')
  await page.getByRole('button', { name: 'Import an Obsidian vault' }).click()
  const box = page.getByRole('dialog')
  await box.getByLabel(/folder/i).fill(path.join(vault, 'nowhere'))
  await box.getByRole('button', { name: 'Look inside' }).click()
  await expect(box.getByRole('alert')).toContainText('There is no folder')
  await box.getByLabel(/folder/i).fill(vault)
  await box.getByRole('button', { name: 'Look inside' }).click()

  await expect(box.getByLabel('Type of Kessra')).toHaveValue('planet')
  await expect(box.getByLabel('Type of Ines')).toHaveValue('character')
  await expect(box.getByLabel('Type of Law')).toHaveValue('note')
  await box.getByLabel('Set everything inside Loose').selectOption('culture')
  await box.getByLabel('Type of Secret').selectOption('')
  await box.getByText('1 file will not come along in full').click()
  await expect(box.getByText('img/notes.pdf')).toBeVisible()
  await box.getByRole('button', { name: 'Import', exact: true }).click()

  const tree = page.getByRole('tree')
  await expect(page.locator('.crumbs [aria-current=page]')).toHaveText(name)
  await tree.getByRole('treeitem', { name: 'Plot' }).click()
  await expect(page.locator('.react-flow__node', { hasText: 'Who lit it?' })).toBeVisible()
  await expect(page.locator('.react-flow__node-entity', { hasText: 'Kessra' })).toBeVisible()
  await page.locator('.react-flow__node-entity', { hasText: 'Kessra' }).getByRole('button', { name: /Open the page/ }).click()
  const text = page.locator('.main .ProseMirror')
  await expect(text.locator('img[src*="/assets/"]')).toHaveJSProperty('naturalWidth', 1)
  await expect(text.locator('blockquote').last()).toContainText('Never let one go out.')
  await text.getByText('the keeper').click()
  await expect(page.locator('.crumbs [aria-current=page]')).toHaveText('Ines')
  await page.getByRole('tab', { name: 'Documents' }).click()
  await expect(page.getByRole('treeitem', { name: 'Law' })).toBeVisible()
  await expect(page.getByRole('treeitem', { name: 'Secret' })).toHaveCount(0)
})
