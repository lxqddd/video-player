import type { MediaNode } from '../../../shared/types'

export interface ArchiveNode extends MediaNode {
  url?: string
  source?: 'desktop' | 'web'
  sourcePath?: string
}

export interface FlatItem {
  path: string
  name: string
  url?: string
  size: number
  rootPath: string
  rootName: string
  location: string
  depth: number
  index: number
}

const VIDEO_PATTERN =
  /\.(mp4|m4v|mov|webm|mkv|avi|ogv|wmv|flv|mpe?g|ts|m2ts|mts|3gp)$/i

export function isVideoName(name: string, type = ''): boolean {
  return VIDEO_PATTERN.test(name) || type.startsWith('video/')
}

export function countFiles(node: ArchiveNode): number {
  if (node.kind === 'file') return 1
  return (node.children ?? []).reduce((total, child) => total + countFiles(child), 0)
}

export function flattenArchive(roots: ArchiveNode[]): FlatItem[] {
  const items: Omit<FlatItem, 'index'>[] = []

  const walk = (
    nodes: ArchiveNode[],
    root: ArchiveNode,
    trail: string[],
    depth: number
  ): void => {
    for (const node of nodes) {
      if (node.kind === 'file') {
        items.push({
          path: node.path,
          name: node.name,
          url: node.url,
          size: node.size ?? 0,
          rootPath: root.path,
          rootName: root.name,
          location: trail.join(' / '),
          depth
        })
      } else {
        walk(node.children ?? [], root, [...trail, node.name], depth + 1)
      }
    }
  }

  for (const root of roots) {
    walk(root.children ?? [], root, [], 0)
  }

  return items.map((item, index) => ({ ...item, index: index + 1 }))
}

export function collectFolderPaths(nodes: ArchiveNode[], paths: string[] = []): string[] {
  for (const node of nodes) {
    if (node.kind === 'dir') {
      paths.push(node.path)
      collectFolderPaths(node.children ?? [], paths)
    }
  }
  return paths
}

export function firstFile(node: ArchiveNode): ArchiveNode | null {
  if (node.kind === 'file') return node
  for (const child of node.children ?? []) {
    const found = firstFile(child)
    if (found) return found
  }
  return null
}

export function filterArchive(roots: ArchiveNode[], rawQuery: string): ArchiveNode[] {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return roots

  const filterNode = (node: ArchiveNode, forced: boolean): ArchiveNode | null => {
    if (node.kind === 'file') {
      return forced || node.name.toLowerCase().includes(query) ? node : null
    }

    const matchesSelf = node.name.toLowerCase().includes(query)
    const children = (node.children ?? [])
      .map((child) => filterNode(child, forced || matchesSelf))
      .filter((child): child is ArchiveNode => child !== null)

    if (children.length === 0 && !matchesSelf) return null
    return { ...node, children }
  }

  return roots
    .map((root) => filterNode(root, false))
    .filter((root): root is ArchiveNode => root !== null)
}

export function mergeRoots(existing: ArchiveNode[], incoming: ArchiveNode[]): ArchiveNode[] {
  const merged = [...existing]
  for (const root of incoming) {
    const index = merged.findIndex((entry) => entry.path === root.path)
    if (index >= 0) {
      merged[index] = root
    } else {
      merged.push(root)
    }
  }
  return merged
}

export function collectWebUrls(node: ArchiveNode, urls: string[] = []): string[] {
  if (node.url) urls.push(node.url)
  for (const child of node.children ?? []) collectWebUrls(child, urls)
  return urls
}

export function describeWatchProgress(
  map: Record<string, { time: number; duration: number }>,
  path: string,
  duration: number
): number | null {
  const entry = map[path]
  if (!entry || duration <= 0) return null
  if (entry.time < 3 || entry.time > duration - 4) return null
  return entry.time
}
