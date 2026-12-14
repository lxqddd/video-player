import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, shell } from 'electron'
import type { MenuItemConstructorOptions, OpenDialogOptions } from 'electron'
import path from 'node:path'
import { scanMany } from './library'
import { handleMediaRequest, MediaGuard, registerMediaScheme } from './media'
import { RootStore } from './store'
import type { MediaNode } from '../shared/types'

if (process.env.NOCTURNE_USER_DATA) {
  app.setPath('userData', process.env.NOCTURNE_USER_DATA)
}

app.setName('Nocturne')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

registerMediaScheme()

const guard = new MediaGuard()
let mainWindow: BrowserWindow | null = null
let store: RootStore

function sendToRenderer(channel: string): void {
  mainWindow?.webContents.send(channel)
}

function buildMenu(): void {
  const isMac = process.platform === 'darwin'

  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Import Folder…',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendToRenderer('menu:import')
        },
        ...(isMac
          ? []
          : ([
              { type: 'separator' as const },
              { role: 'quit' as const }
            ] satisfies MenuItemConstructorOptions[]))
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle Index',
          accelerator: 'CmdOrCtrl+B',
          click: () => sendToRenderer('menu:toggle-sidebar')
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    { role: 'windowMenu' }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

async function registerRoots(targets: string[]): Promise<MediaNode[]> {
  const roots = await scanMany(targets)
  if (roots.length > 0) {
    const persisted = await store.add(roots.map((root) => root.path))
    guard.clear()
    guard.addMany(persisted)
  }
  return roots
}

async function restoreRoots(): Promise<MediaNode[]> {
  const saved = await store.read()
  guard.clear()
  guard.addMany(saved)
  return scanMany(saved)
}

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#0b0907',
    title: 'Nocturne',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 18, y: 20 },
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  const rendererUrl = process.env.ELECTRON_RENDERER_URL
  if (rendererUrl) {
    await mainWindow.loadURL(rendererUrl)
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  app.setAboutPanelOptions({
    applicationName: 'Nocturne',
    applicationVersion: app.getVersion(),
    copyright: 'A private screening room for local films.'
  })

  store = new RootStore(path.join(app.getPath('userData'), 'library.json'))
  guard.addMany(await store.read())

  protocol.handle('vid', (request) => handleMediaRequest(request, guard))

  ipcMain.handle('library:import', async () => {
    const options: OpenDialogOptions = {
      title: 'Import folders into the archive',
      buttonLabel: 'Import',
      properties: ['openDirectory', 'multiSelections']
    }
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled) return null
    return registerRoots(result.filePaths)
  })

  ipcMain.handle('library:scan-paths', async (_event, targets: unknown) => {
    if (!Array.isArray(targets)) return []
    const valid = targets.filter(
      (target): target is string => typeof target === 'string' && target.length > 0
    )
    return registerRoots(valid)
  })

  ipcMain.handle('library:restore', async () => restoreRoots())

  ipcMain.handle('library:remove-root', async (_event, rootPath: unknown) => {
    if (typeof rootPath !== 'string') return
    const remaining = await store.remove(rootPath)
    guard.clear()
    guard.addMany(remaining)
  })

  buildMenu()
  await createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
