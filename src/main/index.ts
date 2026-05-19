import { app, BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { registerScreenshotShortcut, unregisterAll } from './shortcut'
import { registerIpcHandlers, setPendingScreenshotData, setOverlayWindowRef } from './ipc'
import { createTray, destroyTray } from './tray'
import { getSettings } from './store'
import { captureFullScreen, showPermissionGuide } from './screenshot'

let mainWindow: BrowserWindow | null = null
let overlayWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1,
    height: 1,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

function createOverlayWindow(): BrowserWindow {
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.size
  const { x, y } = primaryDisplay.bounds

  const overlay = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    type: 'desktop',       // macOS: 不切换空间
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    overlay.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/#/overlay`)
  } else {
    overlay.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/overlay' })
  }

  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.setVisibleOnAllWorkspaces(true)

  overlay.on('closed', () => {
    overlayWindow = null
    setOverlayWindowRef(null)
    // 遮罩关闭后清掉暂存数据
    setPendingScreenshotData(null)
  })

  setOverlayWindowRef(overlay)

  return overlay
}

function createSettingsWindow(): BrowserWindow {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return settingsWindow
  }

  const win = new BrowserWindow({
    width: 480,
    height: 520,
    resizable: false,
    title: 'Focus Snap 设置',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/#/settings`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash: '/settings' })
  }

  win.on('closed', () => { settingsWindow = null })
  settingsWindow = win
  return win
}

/** 截图 + 显示遮罩 */
async function startScreenshot(): Promise<void> {
  // 防止重复打开：如果已有遮罩窗口，忽略本次触发
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    console.log('[Focus Snap] 遮罩已存在，忽略')
    return
  }

  console.log('[Focus Snap] 快捷键触发截图')

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide()
  }

  // 截图
  let imageDataUrl: string
  try {
    const img = await captureFullScreen()
    imageDataUrl = img.toDataURL()
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[Focus Snap] 截图失败:', msg)
    showPermissionGuide(msg)
    return
  }

  // 暂存截图数据
  setPendingScreenshotData(imageDataUrl)

  // 创建遮罩窗口
  overlayWindow = createOverlayWindow()
}

app.whenReady().then(() => {
  const { autoLaunch } = getSettings()
  if (autoLaunch) {
    app.setLoginItemSettings({ openAtLogin: true })
  }

  mainWindow = createMainWindow()
  createTray(() => createSettingsWindow(), startScreenshot)
  registerIpcHandlers(startScreenshot)

  const ok = registerScreenshotShortcut(startScreenshot)
  if (!ok) {
    console.warn('[Focus Snap] 快捷键注册失败，可能被其他应用占用')
  } else {
    console.log('[Focus Snap] 快捷键已注册')
  }
})

app.on('window-all-closed', () => {})

app.on('before-quit', () => {
  unregisterAll()
  destroyTray()
})

app.on('activate', () => {
  if (mainWindow) mainWindow.show()
})
