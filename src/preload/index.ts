import { contextBridge, ipcRenderer, webUtils } from 'electron'

function subscribe(channel: string, callback: () => void): () => void {
  const listener = (): void => callback()
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api = {
  platform: process.platform,
  isDesktop: true as const,
  importDirectories: (): Promise<unknown> => ipcRenderer.invoke('library:import'),
  scanPaths: (paths: string[]): Promise<unknown> =>
    ipcRenderer.invoke('library:scan-paths', paths),
  restoreLibrary: (): Promise<unknown> => ipcRenderer.invoke('library:restore'),
  removeRoot: (rootPath: string): Promise<void> =>
    ipcRenderer.invoke('library:remove-root', rootPath),
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return ''
    }
  },
  mediaUrl: (filePath: string): string => `vid://media/${encodeURIComponent(filePath)}`,
  checkForUpdates: (): Promise<unknown> => ipcRenderer.invoke('updates:check'),
  openExternal: (url: string): Promise<boolean> =>
    ipcRenderer.invoke('shell:open-external', url),
  onMenuImport: (callback: () => void): (() => void) => subscribe('menu:import', callback),
  onMenuToggleSidebar: (callback: () => void): (() => void) =>
    subscribe('menu:toggle-sidebar', callback),
  onMenuCheckUpdates: (callback: () => void): (() => void) =>
    subscribe('menu:check-updates', callback),
  setLocale: (locale: 'en' | 'zh'): void => {
    ipcRenderer.send('app:set-locale', locale)
  }
}

contextBridge.exposeInMainWorld('nocturne', api)
