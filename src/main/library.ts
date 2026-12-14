import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { MediaNode } from '../shared/types'

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.m4v',
  '.mov',
  '.webm',
  '.mkv',
  '.avi',
  '.ogv',
  '.wmv',
  '.flv',
  '.mpg',
  '.mpeg',
  '.ts',
  '.m2ts',
  '.mts',
  '.3gp'
])

const SKIP_DIRECTORIES = new Set([
  'node_modules',
  '.git',
  '.svn',
  '.hg',
  '$recycle.bin',
  'system volume information',
  '@eadir',
  '#recycle',
  '.trashes',
  '.spotlight-v100',
  '.fseventsd'
])

const MAX_DEPTH = 16
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export function isVideoFile(filePath: string): boolean {
  return VIDEO_EXTENSIONS.has(path.extname(filePath).toLowerCase())
}

export async function scanMediaPath(target: string, depth = 0): Promise<MediaNode | null> {
  const resolved = path.resolve(target)

  let stat
  try {
    stat = await fs.stat(resolved)
  } catch {
    return null
  }

  if (stat.isFile()) {
    if (!isVideoFile(resolved)) return null
    return { name: path.basename(resolved), path: resolved, kind: 'file', size: stat.size }
  }

  if (!stat.isDirectory() || depth > MAX_DEPTH) return null

  const name = path.basename(resolved) || resolved
  if (depth > 0 && (name.startsWith('.') || SKIP_DIRECTORIES.has(name.toLowerCase()))) {
    return null
  }

  let entries
  try {
    entries = await fs.readdir(resolved, { withFileTypes: true })
  } catch {
    return null
  }

  const directories: MediaNode[] = []
  const files: MediaNode[] = []
  const sorted = entries.slice().sort((a, b) => collator.compare(a.name, b.name))

  for (const entry of sorted) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue

    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name.toLowerCase())) continue
      const child = await scanMediaPath(path.join(resolved, entry.name), depth + 1)
      if (child) directories.push(child)
    } else if (entry.isFile() && isVideoFile(entry.name)) {
      const fullPath = path.join(resolved, entry.name)
      try {
        const fileStat = await fs.stat(fullPath)
        files.push({ name: entry.name, path: fullPath, kind: 'file', size: fileStat.size })
      } catch {
        // Unreadable file — leave it out of the index.
      }
    }
  }

  if (directories.length === 0 && files.length === 0) return null

  return { name, path: resolved, kind: 'dir', children: [...directories, ...files] }
}

export async function scanMany(targets: string[]): Promise<MediaNode[]> {
  const roots: MediaNode[] = []
  for (const target of targets) {
    const node = await scanMediaPath(target)
    if (node) roots.push(node)
  }
  return roots
}
