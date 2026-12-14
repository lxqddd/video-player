import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arch = process.argv[2]
const cacheDir = path.join(root, '.cache', 'electron-builder')
mkdirSync(cacheDir, { recursive: true })

const args = ['electron-builder', '--mac', ...(arch ? [`--${arch}`] : []), '--publish', 'never']
const result = spawnSync('npx', args, {
  cwd: root,
  env: { ...process.env, ELECTRON_BUILDER_CACHE: cacheDir },
  stdio: 'inherit',
  shell: process.platform === 'win32'
})

process.exit(result.status ?? 1)
