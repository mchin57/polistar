/** Starts Polistar. `--open` also opens it in the browser. */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { readJson, writeAtomic } from './files.ts'
import { createServer } from './http.ts'
import { WorldStore } from './store.ts'

const root = path.join(import.meta.dirname, '..')
const dataDir = path.resolve(process.env.POLISTAR_DATA || path.join(root, 'data'))
const port = Number(process.env.POLISTAR_PORT || 5200)
const url = `http://localhost:${port}`

function openApp(): void {
  const run = (cmd: string, args: string[]) => {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
    child.on('error', () => console.log(`Open ${url} in your browser.`))
    child.unref()
  }
  if (process.platform !== 'win32') return run(process.platform === 'darwin' ? 'open' : 'xdg-open', [url])
  const bases = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter((b): b is string => !!b)
  for (const exe of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']) {
    for (const base of bases) {
      const file = path.join(base, exe)
      if (fs.existsSync(file)) return run(file, [`--app=${url}`])
    }
  }
  run('cmd', ['/c', 'start', '', url])
}

const store = new WorldStore(dataDir)
const server = createServer(store, { distDir: path.join(root, 'dist') })
const serverFile = path.join(dataDir, 'server.json')

server.on('error', async (err: NodeJS.ErrnoException) => {
  if (err.code !== 'EADDRINUSE') {
    console.error(`Polistar could not start: ${err.message}`)
    process.exit(1)
  }
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(2000) })).json()
    if (health.app === 'polistar') {
      console.log(`Polistar is already running at ${url}`)
      if (process.argv.includes('--open')) openApp()
      process.exitCode = 0
      return
    }
  } catch { /* whatever holds the port is not Polistar */ }
  console.error(`Port ${port} is being used by another program. Close it, or set POLISTAR_PORT to a different number.`)
  process.exitCode = 1
})

server.listen(port, '127.0.0.1', () => {
  writeAtomic(serverFile, JSON.stringify({ port, pid: process.pid }))
  console.log(`Polistar is running at ${url}\nWorlds are kept in ${dataDir}`)
  if (process.argv.includes('--open')) openApp()
})

let stopping = false
function stop(): void {
  if (stopping) return
  stopping = true
  store.flush()
  try {
    if ((readJson(serverFile) as { pid: number }).pid === process.pid) fs.rmSync(serverFile, { force: true })
  } catch { /* already gone */ }
  process.exit(0)
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(signal, stop)
