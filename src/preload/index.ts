import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type AppSettings } from '../shared/types'

const electronAPI = {
  // ── 截图 ──
  captureScreen: (): Promise<string> =>
    ipcRenderer.invoke(IPC.CAPTURE).then((r: any) => {
      if (r.success) return r.data
      throw new Error(r.error)
    }),

  getCapturedScreenshot: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.GET_CAPTURED).then((r: any) => {
      if (r.success) return r.data as string
      throw new Error(r.error)
    }),

  saveToClipboard: (dataUrl: string): Promise<void> =>
    ipcRenderer.invoke(IPC.SAVE_CLIPBOARD, dataUrl).then((r: any) => {
      if (r.success) return
      throw new Error(r.error)
    }),

  saveToFile: (dataUrl: string, defaultPath?: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC.SAVE_FILE, dataUrl, defaultPath).then((r: any) => {
      if (r.success) return r.data as string | null
      throw new Error(r.error)
    }),

  // ── 设置 ──
  getSettings: (): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.GET_SETTINGS).then((r: any) => {
      if (r.success) return r.data as AppSettings
      throw new Error(r.error)
    }),

  saveSettings: (partial: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.SAVE_SETTINGS, partial).then((r: any) => {
      if (r.success) return r.data as AppSettings
      throw new Error(r.error)
    }),

  checkShortcutConflict: (accelerator: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC.CHECK_SHORTCUT, accelerator).then((r: any) => {
      if (r.success) return r.data as boolean
      throw new Error(r.error)
    }),

  // ── 对话框 ──
  selectFolder: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC.SELECT_FOLDER).then((r: any) => {
      if (r.success) return r.data as string | null
      throw new Error(r.error)
    }),

  // ── 窗口 ──
  closeOverlay: (): Promise<void> =>
    ipcRenderer.invoke(IPC.CLOSE_OVERLAY).then((r: any) => {
      if (r.success) return
      throw new Error(r.error)
    }),

  openSettings: (): Promise<void> =>
    ipcRenderer.invoke(IPC.OPEN_SETTINGS).then((r: any) => {
      if (r.success) return
      throw new Error(r.error)
    }),

  // ── 应用 ──
  setAutoLaunch: (enable: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.SET_AUTO_LAUNCH, enable).then((r: any) => {
      if (r.success) return
      throw new Error(r.error)
    }),

  quit: (): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIT).then((r: any) => {
      if (r.success) return
      throw new Error(r.error)
    })
}

export type ElectronAPI = typeof electronAPI

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
