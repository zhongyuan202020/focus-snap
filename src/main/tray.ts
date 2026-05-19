import { Tray, Menu, app, nativeImage } from 'electron'

let tray: Tray | null = null

/** 生成 16×16 托盘图标（蓝色方块带取景框轮廓） */
function createTrayIcon(): Electron.NativeImage {
  const size = 16
  const buf = Buffer.alloc(size * size * 4)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const inner = 3 // 内边距
      const inside = x >= inner && x < size - inner && y >= inner && y < size - inner

      if (inside) {
        // 内部：半透明蓝色
        buf[i] = 74; buf[i + 1] = 144; buf[i + 2] = 226
        buf[i + 3] = 220
      } else {
        // 边框和外部：透明
        buf[i + 3] = 0
      }
    }
  }
  // 边框描边 — 只保留边缘一圈像素
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      const i = (y * size + x) * 4
      const onEdge = x === 0 || x === size - 1 || y === 0 || y === size - 1
      if (onEdge) {
        buf[i] = 74; buf[i + 1] = 144; buf[i + 2] = 226
        buf[i + 3] = 200
      }
    }
  }

  return nativeImage.createFromBuffer(buf, { width: size, height: size })
}

export function createTray(onOpenSettings: () => void, onScreenshot?: () => void): Tray {
  const icon = createTrayIcon()

  tray = new Tray(icon)
  tray.setToolTip('Focus Snap')

  const menuItems: Electron.MenuItemConstructorOptions[] = [
    {
      label: '截图',
      accelerator: 'CommandOrControl+Shift+A',
      click: onScreenshot
    },
    { type: 'separator' },
    {
      label: '设置',
      click: onOpenSettings
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit()
      }
    }
  ]

  const menu = Menu.buildFromTemplate(menuItems)

  tray.setContextMenu(menu)

  // macOS 使用模板图像（自动适配浅色/深色菜单栏）
  if (process.platform === 'darwin') {
    tray.setImage(createTrayIcon())
  }

  return tray
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
