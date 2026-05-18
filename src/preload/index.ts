import { contextBridge, ipcRenderer } from 'electron'

const api = {
  // Settings
  getSettings: (): Promise<Record<string, unknown>> => ipcRenderer.invoke('settings:getAll'),
  setSettings: (settings: Record<string, unknown>): Promise<boolean> =>
    ipcRenderer.invoke('settings:set', settings),

  // Screenshot
  onScreenshotCapture: (callback: (dataUrl: string, displays: Electron.Display[]) => void): void => {
    ipcRenderer.on('screenshot:capture', (_event, dataUrl, displays) => {
      callback(dataUrl, displays)
    })
  },
  completeScreenshot: (dataUrl: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('screenshot:complete', dataUrl),
  cancelScreenshot: (): void => {
    ipcRenderer.send('screenshot:cancel')
  },
  closeOverlay: (): Promise<boolean> => ipcRenderer.invoke('screenshot:closeOverlay'),

  // Listeners cleanup
  removeAllListeners: (channel: string): void => {
    ipcRenderer.removeAllListeners(channel)
  }
}

contextBridge.exposeInMainWorld('electronAPI', api)