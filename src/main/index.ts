import { app, BrowserWindow, globalShortcut, Tray, Menu, nativeImage, ipcMain, systemPreferences } from 'electron'
import { join } from 'path'
import { registerIpcHandlers } from './ipc'
import { getSettings } from './settings'
import { startScreenshot } from './screenshot'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

function createTrayIcon(): Electron.NativeImage {
  // Generate a simple 22x22 PNG programmatically as tray icon
  // This avoids requiring an actual icon file while still being visible in the menu bar
  const size = 22
  // Create a minimal 22x22 RGBA buffer (filled with a visible color)
  const buffer = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const offset = i * 4
    // Create a simple "S" shape silhouette: light gray circle
    const x = i % size
    const y = Math.floor(i / size)
    const cx = size / 2
    const cy = size / 2
    const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    if (dist < size / 2 - 1) {
      // Inner area - white filled circle with visible gray edge
      if (dist > size / 2 - 4) {
        buffer[offset] = 180     // R
        buffer[offset + 1] = 180 // G
        buffer[offset + 2] = 190 // B
      } else {
        buffer[offset] = 255
        buffer[offset + 1] = 255
        buffer[offset + 2] = 255
      }
    } else {
      buffer[offset] = 0
      buffer[offset + 1] = 0
      buffer[offset + 2] = 0
    }
    buffer[offset + 3] = dist < size / 2 - 1 ? 255 : 0 // alpha
  }
  return nativeImage.createFromBuffer(buffer, { width: size, height: size })
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 500,
    height: 700,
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

  // 点击窗口关闭按钮直接退出应用（不再隐藏到托盘）
  mainWindow.on('close', () => {
    if (!isQuitting) {
      isQuitting = true
      app.quit()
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
  const icon = createTrayIcon()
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
  try {
    const settings = getSettings()
    const shortcut = settings.shortcut || 'CommandOrControl+Shift+A'
    globalShortcut.register(shortcut, () => {
      startScreenshot(mainWindow)
    })
  } catch {
    // Silently fail if settings are not available yet
  }
}

// 非阻塞式权限提示：只记录日志，不弹阻塞对话框
function logPermissionWarning(): void {
  if (process.platform !== 'darwin') {
    return
  }
  try {
    const status = systemPreferences.getMediaAccessStatus('screen')
    if (status !== 'granted') {
      console.warn(
        '[FocusSnap] 屏幕录制权限未授予。截图功能可能不可用。\n' +
        '当前状态: ' + status + '\n' +
        '打包应用后，前往：系统偏好设置 → 隐私与安全性 → 屏幕录制，勾选 FocusSnap.app'
      )
    }
  } catch {
    // 开发模式下没有 bundle identifier 会抛异常，忽略即可
    console.warn(
      '[FocusSnap] 无法检测屏幕录制权限（开发模式正常现象）。\n' +
      '打包为 .app 后截图功能会自动工作。'
    )
  }
}

app.whenReady().then(() => {
  registerIpcHandlers()
  createMainWindow()
  createTray()
  logPermissionWarning()
  registerScreenshotShortcut()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// macOS 也退出，确保窗口关闭时进程终止
app.on('window-all-closed', () => {
  if (!isQuitting) {
    isQuitting = true
  }
  app.quit()
})

// Handle shortcut update from settings
ipcMain.on('settings:shortcutChanged', (_event, newShortcut: string) => {
  globalShortcut.unregisterAll()
  registerScreenshotShortcut()
})

