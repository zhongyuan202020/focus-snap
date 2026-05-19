import {
  desktopCapturer,
  clipboard,
  dialog,
  BrowserWindow
} from 'electron'
import * as fs from 'fs'

/**
 * 全屏截图 — 捕获所有屏幕内容
 * desktopCapturer 返回每个屏幕的缩略图
 */
export async function captureFullScreen(): Promise<Electron.NativeImage> {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 0, height: 0 }, // 0 = 实际分辨率
    fetchWindowIcons: false
  })

  if (sources.length === 0) {
    throw new Error('未找到任何屏幕')
  }

  // 返回主显示屏截图（首屏）
  // TODO: 后续实现多显示器合成
  return sources[0]!.thumbnail
}

/**
 * 从截图中裁剪指定区域
 */
export function cropFromImage(
  image: Electron.NativeImage,
  rect: { x: number; y: number; width: number; height: number }
): Electron.NativeImage {
  return image.crop(rect)
}

/**
 * 将图片写入系统剪贴板
 */
export function copyToClipboard(image: Electron.NativeImage): void {
  clipboard.writeImage(image)
}

/**
 * 弹出保存对话框并写入 PNG 文件
 */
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
