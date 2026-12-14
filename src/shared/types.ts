export type MediaKind = 'dir' | 'file'

export interface MediaNode {
  name: string
  path: string
  kind: MediaKind
  size?: number
  children?: MediaNode[]
}

export interface NocturneApi {
  platform: string
  isDesktop: true
  importDirectories: () => Promise<MediaNode[] | null>
  scanPaths: (paths: string[]) => Promise<MediaNode[]>
  restoreLibrary: () => Promise<MediaNode[]>
  removeRoot: (rootPath: string) => Promise<void>
  getPathForFile: (file: File) => string
  mediaUrl: (filePath: string) => string
  onMenuImport: (callback: () => void) => () => void
  onMenuToggleSidebar: (callback: () => void) => () => void
}
