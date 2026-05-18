import { ipcMain, clipboard, nativeImage, dialog, BrowserWindow } from 'electron'
import { getSettings, setSettings } from './settings'

export function registerIpcHandlers(): void {
  // Settings
  ipcMain.handle('settings:get', (_event, key: string) => {
    const settings = getSettings()
    return settings[key as keyof typeof settings]
  })

  ipcMain.handle('settings:getAll', () => {
    return getSettings()
  })

  ipcMain.handle('settings:set', (_event, settings: Record<string, unknown>) => {
    setSettings(settings)
    return true
  })

  // Screenshot: crop result received from renderer
  ipcMain.handle('screenshot:complete', async (_event, dataUrl: string) => {
    try {
      // Convert dataURL to nativeImage and write to clipboard
      const img = nativeImage.createFromDataURL(dataUrl)
      clipboard.writeImage(img)

      // Check if save to local is enabled
      const settings = getSettings()
      if (settings.saveToLocal) {
        const focusedWindow = BrowserWindow.getFocusedWindow()
        if (focusedWindow) {
          const result = await dialog.showSaveDialog(focusedWindow, {
            title: '保存截图',
            defaultPath: getDefaultSavePath(),
            filters: [{ name: 'PNG Images', extensions: ['png'] }]
          })

          if (!result.canceled && result.filePath) {
            const fs = require('fs')
            const buffer = img.toPNG()
            fs.writeFileSync(result.filePath, buffer)
          }
        }
      }

      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Screenshot: cancel
  ipcMain.on('screenshot:cancel', () => {
    // Screenshot window handle is in screenshot.ts
    // This is handled via window close
  })
}

function getDefaultSavePath(): string {
  const now = new Date()
  const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const formattedTime = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`
  return `FocusSnap_${formattedDate}_${formattedTime}.png`
}