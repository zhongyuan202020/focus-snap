import { ipcMain, app, BrowserWindow, dialog, nativeImage } from 'electron'
import { IPC, type AppSettings } from '../shared/types'
import { captureFullScreen, copyToClipboard, saveToFile } from './screenshot'
import { reregisterShortcut, isShortcutRegistered, unregisterAll } from './shortcut'
import { getSettings, setSettings } from './store'

let screenshotCallback: (() => void) | null = null
let pendingScreenshotData: string | null = null
let overlayWindowRef: BrowserWindow | null = null

export function setPendingScreenshotData(data: string | null): void {
  pendingScreenshotData = data
}

export function getPendingScreenshotData(): string | null {
  return pendingScreenshotData
}

export function setOverlayWindowRef(win: BrowserWindow | null): void {
  overlayWindowRef = win
}

export function registerIpcHandlers(cb: () => void): void {
  screenshotCallback = cb

  // ── 截图 ──
  ipcMain.handle(IPC.CAPTURE, async () => {
    try {
      const image = await captureFullScreen()
      return { success: true as const, data: image.toDataURL() }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? '未知错误')
      return { success: false as const, error: `截图失败: ${msg}` }
    }
  })

  // overlay 请求截图数据（由 startScreenshot 提前捕获并暂存）
  ipcMain.handle(IPC.GET_CAPTURED, () => {
    const data = getPendingScreenshotData()
    if (!data) {
      return { success: false as const, error: '没有可用的截图数据' }
    }
    return { success: true as const, data }
  })

  ipcMain.handle(IPC.SAVE_CLIPBOARD, async (_event, dataUrl: string) => {
    try {
      const image = nativeImage.createFromDataURL(dataUrl)
      copyToClipboard(image)
      return { success: true as const }
    } catch (err) {
      return { success: false as const, error: `剪贴板写入失败: ${(err as Error).message}` }
    }
  })

  ipcMain.handle(IPC.SAVE_FILE, async (_event, dataUrl: string, defaultPath?: string) => {
    try {
      const image = nativeImage.createFromDataURL(dataUrl)
      const result = await saveToFile(image, defaultPath)
      return { success: true as const, data: result }
    } catch (err) {
      return { success: false as const, error: `文件保存失败: ${(err as Error).message}` }
    }
  })

  // ── 设置 ──
  ipcMain.handle(IPC.GET_SETTINGS, () => {
    return { success: true as const, data: getSettings() }
  })

  ipcMain.handle(IPC.SAVE_SETTINGS, async (_event, partial: Partial<AppSettings>) => {
    try {
      const settings = setSettings(partial)

      // 如果修改了快捷键，重新注册
      if (partial.shortcut && screenshotCallback) {
        reregisterShortcut(partial.shortcut, screenshotCallback)
      }

      // 如果修改了开机自启
      if (partial.autoLaunch !== undefined) {
        app.setLoginItemSettings({ openAtLogin: partial.autoLaunch })
      }

      return { success: true as const, data: settings }
    } catch (err) {
      return { success: false as const, error: `设置保存失败: ${(err as Error).message}` }
    }
  })

  ipcMain.handle(IPC.CHECK_SHORTCUT, (_event, accelerator: string) => {
    const taken = isShortcutRegistered(accelerator)
    return { success: true as const, data: taken }
  })

  // ── 对话框 ──
  ipcMain.handle(IPC.SELECT_FOLDER, async () => {
    try {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win ?? undefined, {
        properties: ['openDirectory']
      })
      if (result.canceled || result.filePaths.length === 0) {
        return { success: true as const, data: null }
      }
      return { success: true as const, data: result.filePaths[0] }
    } catch (err) {
      return { success: false as const, error: `选择文件夹失败: ${(err as Error).message}` }
    }
  })

  // ── 窗口 ──
  ipcMain.handle(IPC.CLOSE_OVERLAY, () => {
    if (overlayWindowRef && !overlayWindowRef.isDestroyed()) {
      overlayWindowRef.close()
    }
    return { success: true as const }
  })

  ipcMain.handle(IPC.OPEN_SETTINGS, () => {
    // 由 main/index.ts 处理
    return { success: true as const }
  })

  // ── 应用 ──
  ipcMain.handle(IPC.SET_AUTO_LAUNCH, (_event, enable: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enable })
    return { success: true as const }
  })

  ipcMain.handle(IPC.QUIT, () => {
    unregisterAll()
    app.quit()
    return { success: true as const }
  })
}
