/** IPC 通道名 — 集中管理，防止拼写错误 */
export const IPC = {
  // 截图
  CAPTURE: 'screenshot:capture',
  GET_CAPTURED: 'screenshot:get-captured',
  SAVE_CLIPBOARD: 'screenshot:save-to-clipboard',
  SAVE_FILE: 'screenshot:save-to-file',

  // 设置
  GET_SETTINGS: 'settings:get',
  SAVE_SETTINGS: 'settings:save',
  CHECK_SHORTCUT: 'shortcut:check-conflict',

  // 对话框
  SELECT_FOLDER: 'dialog:select-folder',

  // 窗口
  CLOSE_OVERLAY: 'window:close-overlay',
  OPEN_SETTINGS: 'window:open-settings',

  // 应用
  SET_AUTO_LAUNCH: 'app:set-auto-launch',
  QUIT: 'app:quit'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]

/** IPC 统一返回格式 */
export interface IpcSuccess<T = void> {
  success: true
  data: T
}

export interface IpcError {
  success: false
  error: string
}

export type IpcResult<T = void> = IpcSuccess<T> | IpcError

/** 应用设置结构 */
export interface AppSettings {
  shortcut: string
  autoLaunch: boolean
  savePath: string
}

/** 默认设置 */
export const DEFAULT_SETTINGS: AppSettings = {
  shortcut: process.platform === 'darwin' ? 'Command+Shift+A' : 'Ctrl+Shift+A',
  autoLaunch: false,
  savePath: ''
}
