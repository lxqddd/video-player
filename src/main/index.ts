import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, protocol, shell, Tray } from 'electron'
import type { MenuItemConstructorOptions, OpenDialogOptions } from 'electron'
import path from 'node:path'
import { scanMany } from './library'
import { handleMediaRequest, MediaGuard, registerMediaScheme } from './media'
import { RootStore } from './store'
import { checkForUpdates, isAllowedExternalUrl } from './updater'
import type { Locale, MediaNode } from '../shared/types'

const menuText: Record<Locale, Record<string, string>> = {
  en: {
    file: 'File',
    importFolder: 'Import Folder…',
    view: 'View',
    toggleIndex: 'Toggle Index',
    dialogTitle: 'Import folders into the archive',
    dialogButton: 'Import',
    about: 'A private screening room for local films.',
    edit: 'Edit',
    window: 'Window',
    help: 'Help',
    trayShow: 'Show Nocturne',
    trayQuit: 'Quit Nocturne',
    checkUpdates: 'Check for Updates…'
  },
  zh: {
    file: '文件',
    importFolder: '导入文件夹…',
    view: '视图',
    toggleIndex: '展开 / 收起索引',
    dialogTitle: '将文件夹导入片库',
    dialogButton: '导入',
    about: '为本地影片准备的私人放映室。',
    edit: '编辑',
    window: '窗口',
    help: '帮助',
    trayShow: '显示 Nocturne',
    trayQuit: '退出 Nocturne',
    checkUpdates: '检查更新…'
  }
}

let currentLocale: Locale = 'en'

if (process.env.NOCTURNE_USER_DATA) {
  app.setPath('userData', process.env.NOCTURNE_USER_DATA)
}

app.setName('Nocturne')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

registerMediaScheme()

const guard = new MediaGuard()
let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let store: RootStore

function sendToRenderer(channel: string): void {
  mainWindow?.webContents.send(channel)
}

function showMainWindow(): void {
  if (!mainWindow) {
    void createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function refreshTrayMenu(): void {
  if (!tray) return
  const text = menuText[currentLocale]
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: text.trayShow, click: () => showMainWindow() },
      { type: 'separator' },
      {
        label: text.importFolder,
        click: () => {
          if (!mainWindow) {
            void createWindow()
            return
          }
          showMainWindow()
          sendToRenderer('menu:import')
        }
      },
      { label: text.toggleIndex, click: () => sendToRenderer('menu:toggle-sidebar') },
      {
        label: text.checkUpdates,
        click: () => {
          if (!mainWindow) {
            void createWindow()
            return
          }
          showMainWindow()
          sendToRenderer('menu:check-updates')
        }
      },
      { type: 'separator' },
      { label: text.trayQuit, click: () => app.quit() }
    ])
  )
}

function createTray(): void {
  if (tray) return
  const isMac = process.platform === 'darwin'
  const fileName = isMac ? 'trayTemplate.png' : 'tray.png'
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, fileName)
    : path.join(__dirname, '../../build', fileName)
  const image = nativeImage.createFromPath(iconPath)
  if (image.isEmpty()) return
  if (isMac) image.setTemplateImage(true)
  tray = new Tray(image)
  tray.setToolTip('Nocturne')
  if (!isMac) tray.on('click', () => showMainWindow())
  refreshTrayMenu()
}

function applyDevDockIcon(): void {
  if (process.platform !== 'darwin' || app.isPackaged || !app.dock) return
  const image = nativeImage.createFromPath(path.join(__dirname, '../../build/icon.png'))
  if (!image.isEmpty()) app.dock.setIcon(image)
}

function buildMenu(locale: Locale = currentLocale): void {
  const isMac = process.platform === 'darwin'
  const text = menuText[locale]

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'Nocturne',
            submenu: [
              { role: 'about' as const },
              {
                label: text.checkUpdates,
                click: () => sendToRenderer('menu:check-updates')
              },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]
      : []),
    {
      label: text.edit,
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: text.file,
      submenu: [
        {
          label: text.importFolder,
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
      label: text.view,
      submenu: [
        {
          label: text.toggleIndex,
          accelerator: 'CmdOrCtrl+B',
          click: () => sendToRenderer('menu:toggle-sidebar')
        },
        { type: 'separator' },
        { role: 'reload', label: locale === 'zh' ? '重新加载' : 'Reload' },
        { role: 'forceReload', label: locale === 'zh' ? '强制重新加载' : 'Force Reload' },
        { role: 'toggleDevTools', label: locale === 'zh' ? '开发者工具' : 'Toggle Developer Tools' },
        { type: 'separator' },
        { role: 'resetZoom', label: locale === 'zh' ? '实际大小' : 'Actual Size' },
        { role: 'zoomIn', label: locale === 'zh' ? '放大' : 'Zoom In' },
        { role: 'zoomOut', label: locale === 'zh' ? '缩小' : 'Zoom Out' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: locale === 'zh' ? '进入 / 退出全屏' : 'Toggle Full Screen' }
      ]
    },
    {
      label: text.window,
      submenu: isMac
        ? [
            { role: 'minimize' },
            { role: 'zoom' },
            { type: 'separator' },
            { role: 'front' }
          ]
        : [{ role: 'minimize' }, { role: 'close' }]
    },
    ...(isMac
      ? []
      : ([
          {
            label: text.help,
            submenu: [
              {
                label: text.checkUpdates,
                click: () => sendToRenderer('menu:check-updates')
              }
            ]
          }
        ] satisfies MenuItemConstructorOptions[]))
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
    copyright: menuText[currentLocale].about
  })

  ipcMain.on('app:set-locale', (_event, locale: unknown) => {
    if (locale !== 'en' && locale !== 'zh') return
    if (locale === currentLocale) return
    currentLocale = locale
    buildMenu(locale)
    refreshTrayMenu()
    app.setAboutPanelOptions({
      applicationName: 'Nocturne',
      applicationVersion: app.getVersion(),
      copyright: menuText[locale].about
    })
  })

  store = new RootStore(path.join(app.getPath('userData'), 'library.json'))
  guard.addMany(await store.read())

  protocol.handle('vid', (request) => handleMediaRequest(request, guard))

  ipcMain.handle('library:import', async () => {
    const text = menuText[currentLocale]
    const options: OpenDialogOptions = {
      title: text.dialogTitle,
      buttonLabel: text.dialogButton,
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

  ipcMain.handle('updates:check', () => checkForUpdates())

  ipcMain.handle('shell:open-external', async (_event, url: unknown) => {
    if (!isAllowedExternalUrl(url)) return false
    try {
      await shell.openExternal(url)
      return true
    } catch {
      return false
    }
  })

  buildMenu()
  createTray()
  applyDevDockIcon()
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
