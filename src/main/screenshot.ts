import { desktopCapturer, clipboard, dialog, BrowserWindow, screen } from 'electron'
import * as fs from 'fs'

/**
 * 全屏截图 — 使用 desktopCapturer API
 */
export async function captureFullScreen(): Promise<Electron.NativeImage> {
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.size

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width, height },
    fetchWindowIcons: false
  })

  if (sources.length === 0) throw new Error('未找到任何屏幕')

  const thumbnail = sources[0]!.thumbnail
  if (thumbnail.isEmpty()) throw new Error('截图内容为空')

  return thumbnail
}

/**
 * 显示权限引导对话框
 */
export function showPermissionGuide(errMsg: string): void {
  const isMac = process.platform === 'darwin'
  dialog.showErrorBox(
    '需要屏幕录制权限',
    isMac
      ? `Focus Snap 需要屏幕录制权限才能截图。

错误: ${errMsg}

请前往：
  系统设置 → 隐私与安全性 → 屏幕录制
  → 勾选 "Terminal" 或 "iTerm2"（开发模式）
  → 或勾选 "Focus Snap"（打包后）

开启后请重启应用。`
      : `截图失败: ${errMsg}

请确保没有其他应用独占屏幕捕获权限。`
  )
}

export function copyToClipboard(image: Electron.NativeImage): void {
  clipboard.writeImage(image)
}

export async function saveToFile(
  image: Electron.NativeImage,
  defaultPath?: string
): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow()
  const result = await dialog.showSaveDialog(win ?? undefined, {
    defaultPath: defaultPath || generateDefaultFilename(),
    filters: [{ name: 'PNG 图片', extensions: ['png'] }]
  })

  if (result.canceled || !result.filePath) return null

  const png = image.toPNG()
  fs.writeFileSync(result.filePath, png)
  return result.filePath
}

function generateDefaultFilename(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `FocusSnap_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.png`
}
