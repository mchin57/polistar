import { execFile } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { clean, PNG, tmp } from './helpers.ts'

const root = path.join(import.meta.dirname, '..')
let dir: string, env: NodeJS.ProcessEnv

const freePort = () => new Promise<number>((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address() as net.AddressInfo
    s.close(() => resolve(port))
  })
})

function cli(args: string[], input?: string): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve) => {
    const child = execFile(process.execPath, [path.join(root, 'cli', 'polistar.ts'), ...args], { env }, (error, out, err) =>
      resolve({ code: error ? Number(error.code) : 0, out, err }))
    child.stdin!.end(input ?? '')
  })
}
async function ok(args: string[], input?: string): Promise<string> {
  const r = await cli(args, input)
  expect(r.err, args.join(' ')).toBe('')
  expect(r.code).toBe(0)
  return r.out
}

beforeAll(async () => {
  dir = tmp()
  env = { ...process.env, POLISTAR_DATA: dir, POLISTAR_PORT: String(await freePort()) }
})
afterAll(async () => {
  try { process.kill(JSON.parse(fs.readFileSync(path.join(dir, 'server.json'), 'utf8')).pid) } catch { /* already gone */ }
  await new Promise((r) => setTimeout(r, 300))
  clean(dir)
})

describe('command line', () => {
  it('starts the server itself when it is not running', async () => {
    expect(await ok(['worlds'])).toContain('No worlds yet.')
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'server.json'), 'utf8')).port).toBe(Number(env.POLISTAR_PORT))
  }, 30000)

  it('says it is already running when started twice', async () => {
    const out = await new Promise<string>((resolve) => execFile(process.execPath, [path.join(root, 'server', 'main.ts')], { env }, (_e, o) => resolve(o)))
    expect(out).toContain('already running')
  }, 30000)

  it('builds and reads a world', async () => {
    expect(await ok(['new-world', 'Verge'])).toContain('(verge)')
    expect(await ok(['add', 'system', 'Meridian', '--summary', 'A system'])).toContain('World: Verge (verge)')
    expect(await ok(['add', 'planet', 'Kessra', '--in', 'Meridian', '--field', 'climate=dry', '--tag', 'desert', '--start', '-20'])).toContain('Added Kessra')
    await ok(['add', 'empire', 'Hegemony'])
    await ok(['set', 'Meridian/Kessra', '--field', 'climate=', '--field', 'day=26 hours', '--summary', 'Sand'])
    expect(await ok(['relate', 'Hegemony', 'rules', 'Kessra', '--note', 'loosely'])).toContain('relation r-')
    expect(await ok(['note', 'Kessra', 'check the moons', '--color', 'blue'])).toContain('Added note')
    await ok(['doc', 'Kessra', '--set', 'Hot.'])
    await ok(['doc', 'Kessra', '--append-file', '-'], 'Very hot.')
    const shown = await ok(['show', 'Kessra'])
    for (const want of ['day: 26 hours', 'ruled by → Hegemony', 'relation r-', 'note blue', 'Hot.\n\nVery hot.', 'docRev 2', 'dates: -20']) expect(shown).toContain(want)
    expect(shown).not.toContain('climate: dry')
    expect(await ok(['tree', '--depth', '1'])).toContain('Meridian [system, idea]')
    expect(await ok(['search', 'sand'])).toContain('Kessra')
    expect(await ok(['history'])).toContain('claude  Added planet Kessra')
    expect(await ok(['check'])).toContain('World: Verge')
    expect(await ok(['status'])).toContain('Open world: none')
    expect(await ok(['goto', 'Kessra'])).toContain('Nobody has this world open')
    expect(JSON.parse(await ok(['show', 'Kessra', '--json'])).entity.name).toBe('Kessra')
  }, 60000)

  it('moves, deletes, restores, applies, undoes', async () => {
    await ok(['move', 'Kessra', 'Hegemony'])
    expect(await ok(['delete', 'Hegemony'])).toContain('1 things inside')
    await ok(['restore', 'Hegemony'])
    const applied = await ok(['apply', '-'], JSON.stringify({ label: 'Two', ops: [
      { op: 'entity.create', ref: 'x', parentId: 'root', type: 'faction', name: 'Drift', doc: 'With [Sill](world:$y).' },
      { op: 'entity.create', ref: 'y', parentId: '$x', type: 'character', name: 'Sill' },
    ] }))
    expect(applied).toMatch(/x → e-[0-9a-f]+\n {2}y → e-/)
    expect(await ok(['undo'])).toContain('Undid: Two')
    expect(await ok(['redo'])).toContain('Redid: Two')
    const png = path.join(dir, 'p.png')
    fs.writeFileSync(png, PNG)
    expect(await ok(['upload', png])).toMatch(/[0-9a-f]{24}\.png/)
    const zip = path.join(dir, 'out.zip')
    await ok(['export', zip])
    expect(fs.statSync(zip).size).toBeGreaterThan(100)
  }, 60000)

  it('uses the library', async () => {
    const list = await ok(['library'])
    const first = /^([a-z0-9-]+) {2}\[/m.exec(list)?.[1]
    if (!first) return
    await ok(['library-show', first])
    expect(await ok(['use', first, '--name', 'From The Shelf'])).toContain('Added From The Shelf')
  }, 30000)

  it('fails with one clear sentence', async () => {
    for (const [args, want] of [
      [['show', 'Nobody'], 'Nothing is called'],
      [['frobnicate'], 'no command'],
      [['add', 'planet'], 'Missing a name'],
      [['add', 'planet', 'P', '--bogus', '1'], 'no --bogus'],
      [['doc', 'Kessra', '--set', 'x', '--rev', '0'], 'changed since you read it'],
      [['tree', '--world', 'zzz'], 'no world'],
    ] as const) {
      const r = await cli([...args])
      expect(r.code, args.join(' ')).toBe(1)
      expect(r.err).toContain(want)
    }
    expect(await ok(['help', 'doc'])).toContain('--append-file')
  }, 60000)
})
