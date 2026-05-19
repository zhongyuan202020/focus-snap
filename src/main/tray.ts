import { Tray, Menu, app, nativeImage } from 'electron'

let tray: Tray | null = null

export function createTray(onOpenSettings: () => void): Tray {
  // 16x16 简单图标（用 nativeImage 创建纯色占位图标）
  const icon = nativeImage.createEmpty()

  tray = new Tray(icon)
  tray.setToolTip('Focus Snap')

  const menu = Menu.buildFromTemplate([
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
  ])

  tray.setContextMenu(menu)

  // TODO: 后续替换为真实图标文件
  // tray.setImage(/* 从 resources/ 加载图标 */)

  return tray
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
