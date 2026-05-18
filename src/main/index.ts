import { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, ipcMain, screen, systemPreferences } from 'electron'
import { join } from 'path'
import { registerIpcHandlers } from './ipc'
import { getSettings } from './settings'
import { startScreenshot } from './screenshot'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 500,
    show: false,
    frame: true,
    resizable: true,
    title: 'FocusSnap',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  // In dev mode, load from vite dev server
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function createTray(): void {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开设置',
      click: (): void => {
        mainWindow?.show()
        mainWindow?.focus()
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: (): void => {
        isQuitting = true
        app.quit()
      }
    }
  ])

  tray.setToolTip('FocusSnap')
  tray.setContextMenu(contextMenu)

  tray.on('click', (): void => {
    mainWindow?.show()
    mainWindow?.focus()
  })
}

function registerScreenshotShortcut(): void {
  const settings = getSettings()
  const shortcut = settings.shortcut || 'CommandOrControl+Shift+A'

  globalShortcut.register(shortcut, () => {
    startScreenshot(mainWindow)
  })
}

function checkScreenRecordingPermission(): boolean {
  if (process.platform !== 'darwin') {
    return true
  }

  const status = systemPreferences.getMediaAccessStatus('screen')
  return status === 'granted'
}

app.whenReady().then(() => {
  registerIpcHandlers()
  createMainWindow()
  createTray()

  if (!checkScreenRecordingPermission()) {
    const result = require('electron').dialog.showMessageBoxSync({
      type: 'info',
      title: '需要屏幕录制权限',
      message: 'FocusSnap 需要屏幕录制权限来进行截图。',
      detail: '请前往 系统偏好设置 → 隐私与安全性 → 屏幕录制，勾选 FocusSnap 后重新启动应用。',
      buttons: ['我知道了']
    })
  }

  registerScreenshotShortcut()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Handle shortcut update from settings
ipcMain.on('settings:shortcutChanged', (_event, newShortcut: string) => {
  globalShortcut.unregisterAll()
  registerScreenshotShortcut()
})

