import type { ArchiveNode } from './archive'
import { isVideoName } from './archive'

interface CollectedFile {
  file: File
  relativePath: string
}

interface FileSystemEntryLike {
  isFile: boolean
  isDirectory: boolean
  name: string
  file?: (success: (file: File) => void, error?: (error: unknown) => void) => void
  createReader?: () => {
    readEntries: (success: (entries: FileSystemEntryLike[]) => void, error?: (error: unknown) => void) => void
  }
}

function readEntryFile(entry: FileSystemEntryLike): Promise<File | null> {
  return new Promise((resolve) => {
    if (!entry.file) {
      resolve(null)
      return
    }
    entry.file(
      (file) => resolve(file),
      () => resolve(null)
    )
  })
}

function readAllEntries(reader: {
  readEntries: (success: (entries: FileSystemEntryLike[]) => void, error?: (error: unknown) => void) => void
}): Promise<FileSystemEntryLike[]> {
  return new Promise((resolve) => {
    const collected: FileSystemEntryLike[] = []
    const readBatch = (): void => {
      reader.readEntries(
        (entries) => {
          if (entries.length === 0) {
            resolve(collected)
            return
          }
          collected.push(...entries)
          readBatch()
        },
        () => resolve(collected)
      )
    }
    readBatch()
  })
}

async function walkEntry(entry: FileSystemEntryLike, prefix: string, out: CollectedFile[]): Promise<void> {
  if (entry.isFile) {
    const file = await readEntryFile(entry)
    if (file && isVideoName(file.name, file.type)) {
      out.push({ file, relativePath: prefix ? `${prefix}/${file.name}` : file.name })
    }
    return
  }

  if (entry.isDirectory && entry.createReader) {
    const entries = await readAllEntries(entry.createReader())
    const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name
    for (const child of entries) {
      await walkEntry(child, nextPrefix, out)
    }
  }
}

export async function collectDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items ?? [])
  const supportsEntries = items.some((item) => typeof item.webkitGetAsEntry === 'function')

  if (supportsEntries) {
    const collected: CollectedFile[] = []
    const pending: Promise<void>[] = []

    for (const item of items) {
      if (item.kind !== 'file') continue
      const entry = item.webkitGetAsEntry?.() as FileSystemEntryLike | null
      if (entry) {
        pending.push(walkEntry(entry, '', collected))
      }
    }

    await Promise.all(pending)
    if (collected.length > 0) {
      const files: File[] = []
      for (const { file, relativePath } of collected) {
        try {
          Object.defineProperty(file, 'webkitRelativePath', {
            value: relativePath,
            configurable: true
          })
        } catch {
          // The file still imports as a loose reel if the property cannot be shadowed.
        }
        files.push(file)
      }
      return files
    }
  }

  return Array.from(dataTransfer.files ?? [])
}

let virtualCounter = 0

function nextVirtualPath(): string {
  virtualCounter += 1
  return `web:${Date.now().toString(36)}:${virtualCounter}`
}

function sortNodes(nodes: ArchiveNode[]): ArchiveNode[] {
  return nodes.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })
}

interface MutableDir extends ArchiveNode {
  kind: 'dir'
  children: ArchiveNode[]
}

interface TrieNode {
  name: string
  children: Map<string, TrieNode>
  files: File[]
}

export function buildWebRoots(files: File[]): ArchiveNode[] {
  const groups = new Map<string, TrieNode>()
  const looseRoot: TrieNode = { name: 'IMPORTED FILES', children: new Map(), files: [] }

  for (const file of files) {
    if (!isVideoName(file.name, file.type)) continue
    const relative =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const segments = relative.split('/').filter(Boolean)
    if (segments.length === 0) continue

    if (segments.length === 1) {
      looseRoot.files.push(file)
      continue
    }

    const [topName, ...rest] = segments
    let group = groups.get(topName)
    if (!group) {
      group = { name: topName, children: new Map(), files: [] }
      groups.set(topName, group)
    }

    let cursor = group
    for (const segment of rest.slice(0, -1)) {
      let child = cursor.children.get(segment)
      if (!child) {
        child = { name: segment, children: new Map(), files: [] }
        cursor.children.set(segment, child)
      }
      cursor = child
    }
    cursor.files.push(file)
  }

  const makeFiles = (dir: TrieNode): ArchiveNode[] =>
    dir.files.map((file) => ({
      name: file.name,
      path: nextVirtualPath(),
      kind: 'file' as const,
      size: file.size,
      url: URL.createObjectURL(file),
      source: 'web' as const
    }))

  const buildDir = (dir: TrieNode): MutableDir => {
    const children: ArchiveNode[] = []
    for (const child of dir.children.values()) {
      children.push(buildDir(child))
    }
    children.push(...makeFiles(dir))
    return {
      name: dir.name,
      path: nextVirtualPath(),
      kind: 'dir',
      children: sortNodes(children),
      source: 'web'
    }
  }

  const roots: ArchiveNode[] = []
  if (looseRoot.files.length > 0) {
    const children = makeFiles(looseRoot)
    if (children.length > 0) {
      roots.push({
        name: 'IMPORTED FILES',
        path: nextVirtualPath(),
        kind: 'dir',
        children: sortNodes(children),
        source: 'web'
      })
    }
  }

  for (const group of groups.values()) {
    roots.push(buildDir(group))
  }

  return roots.sort((a, b) => a.name.localeCompare(b.name))
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}
