export type MediaKind = 'dir' | 'file'

export type Locale = 'en' | 'zh'

export interface MediaNode {
  name: string
  path: string
  kind: MediaKind
  size?: number
  children?: MediaNode[]
}

export type UpdateStatus = 'available' | 'up-to-date' | 'no-release' | 'error'

export type UpdateAssetKind = 'dmg' | 'zip' | 'other'

export type UpdateAssetArch = 'arm64' | 'x64' | 'web' | 'other'

export interface UpdateAsset {
  name: string
  url: string
  size: number
  kind: UpdateAssetKind
  arch: UpdateAssetArch
}

export interface UpdateResult {
  status: UpdateStatus
  currentVersion: string
  latestVersion?: string
  tagName?: string
  releaseName?: string
  notes?: string
  publishedAt?: string
  htmlUrl?: string
  releasesUrl: string
  assets?: UpdateAsset[]
  arch?: string
  platform?: string
  code?: number
}

export interface NocturneApi {
  platform: string
  isDesktop: true
  setLocale: (locale: Locale) => void
  importDirectories: () => Promise<MediaNode[] | null>
  scanPaths: (paths: string[]) => Promise<MediaNode[]>
  restoreLibrary: () => Promise<MediaNode[]>
  removeRoot: (rootPath: string) => Promise<void>
  getPathForFile: (file: File) => string
  mediaUrl: (filePath: string) => string
  checkForUpdates: () => Promise<UpdateResult>
  openExternal: (url: string) => Promise<boolean>
  onMenuImport: (callback: () => void) => () => void
  onMenuToggleSidebar: (callback: () => void) => () => void
  onMenuCheckUpdates: (callback: () => void) => () => void
}
