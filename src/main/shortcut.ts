import { globalShortcut } from 'electron'
import { getSettings } from './store'

type ShortcutCallback = () => void

let currentAccelerator = ''
let currentCallback: ShortcutCallback | null = null

/** 注册全局截图快捷键 */
export function registerScreenshotShortcut(callback: ShortcutCallback): boolean {
  const { shortcut } = getSettings()
  return _register(shortcut, callback)
}

/** 用指定快捷键注册（设置页修改后调用） */
export function reregisterShortcut(accelerator: string, callback: ShortcutCallback): boolean {
  unregisterShortcut()
  return _register(accelerator, callback)
}

/** 检测快捷键是否被其他应用占用 */
export function isShortcutRegistered(accelerator: string): boolean {
  return globalShortcut.isRegistered(accelerator)
}

/** 注销当前快捷键 */
export function unregisterShortcut(): void {
  if (currentAccelerator) {
    globalShortcut.unregister(currentAccelerator)
    currentAccelerator = ''
    currentCallback = null
  }
}

/** 注销所有快捷键（应用退出时调用） */
export function unregisterAll(): void {
  globalShortcut.unregisterAll()
  currentAccelerator = ''
  currentCallback = null
}

function _register(accelerator: string, callback: ShortcutCallback): boolean {
  try {
    const ok = globalShortcut.register(accelerator, callback)
    if (ok) {
      currentAccelerator = accelerator
      currentCallback = callback
    }
    return ok
  } catch {
    return false
  }
}
