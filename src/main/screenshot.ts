import { clipboard, dialog, BrowserWindow, screen } from 'electron'
import * as fs from 'fs'

/**
 * 全屏截图 — 使用 desktopCapturer API
 * 适用于已授权屏幕录制权限的环境
 */
export async function captureFullScreenDesktopCapturer(): Promise<Electron.NativeImage> {
  const { desktopCapturer } = require('electron')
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
 * 全屏截图 — 主入口
 * 优先用 desktopCapturer，失败则通过 IPC 让 renderer 用 getDisplayMedia 兜底
 */
export async function captureFullScreen(win: BrowserWindow): Promise<Electron.NativeImage> {
  // 先尝试 desktopCapturer
  try {
    return await captureFullScreenDesktopCapturer()
  } catch (err) {
    console.warn('[Focus Snap] desktopCapturer 失败，尝试 getDisplayMedia:', (err as Error).message)
  }

  // 兜底：让 renderer 用 getDisplayMedia
  try {
    const dataUrl = await win.webContents.executeJavaScript(`
      (async () => {
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({
            video: { width: { ideal: screen.width }, height: { ideal: screen.height } },
            audio: false
          });
          const track = stream.getVideoTracks()[0];
          const img = await new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.srcObject = stream;
            video.onloadedmetadata = () => {
              video.play();
              const canvas = document.createElement('canvas');
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(video, 0, 0);
              // 停止所有轨道
              track.stop();
              stream.getTracks().forEach(t => t.stop());
              resolve(canvas.toDataURL('image/png'));
            };
            video.onerror = reject;
          });
          return img;
        } catch(e) {
          return null;
        }
      })()
    `, true)

    if (dataUrl) {
      const { nativeImage } = require('electron')
      return nativeImage.createFromDataURL(dataUrl)
    }
  } catch (err) {
    console.error('[Focus Snap] getDisplayMedia 也失败了:', err)
  }

  throw new Error(
    '截图失败：无法捕获屏幕。\n\n' +
    'macOS 请前往：系统设置 → 隐私与安全性 → 屏幕录制 → 勾选 Focus Snap（或终端应用）\n' +
    'Windows 请确保没有其他应用独占屏幕捕获权限'
  )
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
