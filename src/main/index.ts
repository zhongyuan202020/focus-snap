import { app, BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { registerScreenshotShortcut, unregisterAll } from './shortcut'
import { registerIpcHandlers, setPendingScreenshotData } from './ipc'
import { IPC } from '../shared/types'
import { createTray, destroyTray } from './tray'
import { getSettings } from './store'

let mainWindow: BrowserWindow | null = null
let overlayWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null
let pendingScreenshotData: string | null = null // 截图数据暂存

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1,
    height: 1,
    show: false, // 启动时不显示
    frame: false,
    transparent: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // 开发环境加载 dev server，生产环境加载打包文件
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

/** 创建全屏遮罩窗口（截图时调用） */
function createOverlayWindow(): BrowserWindow {
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.size

  const overlay = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    fullscreen: true,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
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
    overlay.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: '/overlay'
    })
  }

  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.setVisibleOnAllWorkspaces(true)

  overlay.on('closed', () => {
    overlayWindow = null
  })

  return overlay
}

/** 创建设置窗口 */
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
    win.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: '/settings'
    })
  }

  win.on('closed', () => {
    settingsWindow = null
  })

  settingsWindow = win
  return win
}

/** 截图 + 显示遮罩 */
async function startScreenshot(): Promise<void> {
  // 隐藏主窗口
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide()
  }

  let imageDataUrl: string | null = null

  // 先用 desktopCapturer 尝试截图
  try {
    const { captureFullScreenDesktopCapturer } = require('./screenshot')
    const img = await captureFullScreenDesktopCapturer()
    imageDataUrl = img.toDataURL()
  } catch {
    // desktopCapturer 失败 → 用主窗口的 renderer 执行 getDisplayMedia
    if (!mainWindow || mainWindow.isDestroyed()) {
      console.error('[Focus Snap] 无可用窗口进行截图')
      return
    }
    try {
      imageDataUrl = await mainWindow.webContents.executeJavaScript(`
        (async () => {
          try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
              video: { width: { ideal: screen.width }, height: { ideal: screen.height } },
              audio: false
            });
            const track = stream.getVideoTracks()[0];
            const result = await new Promise((resolve, reject) => {
              const video = document.createElement('video');
              video.srcObject = stream;
              video.onloadedmetadata = () => {
                video.play();
                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(video, 0, 0);
                track.stop();
                stream.getTracks().forEach(t => t.stop());
                resolve(canvas.toDataURL('image/png'));
              };
              video.onerror = reject;
            });
            return result;
          } catch(e) {
            return null;
          }
        })()
      `)
      if (!imageDataUrl) {
        console.error('[Focus Snap] 用户取消了屏幕选择')
        return
      }
    } catch (err) {
      console.error('[Focus Snap] 截图失败:', err)
      return
    }
  }

  // 暂存截图数据，供 overlay 窗口通过 IPC 读取
  setPendingScreenshotData(imageDataUrl)

  // 创建遮罩窗口
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.close()
  }
  overlayWindow = createOverlayWindow()
}

app.whenReady().then(() => {
  // 设置开机自启
  const { autoLaunch } = getSettings()
  if (autoLaunch) {
    app.setLoginItemSettings({ openAtLogin: true })
  }

  // 创建主窗口（隐藏）
  mainWindow = createMainWindow()

  // 创建系统托盘（设置 → 打开设置窗口）
  createTray(() => createSettingsWindow())

  // 注册 IPC 处理器
  registerIpcHandlers(startScreenshot)

  // 注册全局截图快捷键
  const ok = registerScreenshotShortcut(startScreenshot)
  if (!ok) {
    console.warn('快捷键注册失败，可能被其他应用占用')
  }
})

app.on('window-all-closed', () => {
  // 不退出 — 保持托盘
})

app.on('before-quit', () => {
  unregisterAll()
  destroyTray()
})

// macOS 下点击 dock 图标时显示主窗口
app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show()
  }
})
