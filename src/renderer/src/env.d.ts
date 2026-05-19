/// <reference types="vite/client" />

interface DisplayBounds {
  x: number
  y: number
  width: number
  height: number
}

interface WindowBoundsItem {
  id: number
  title: string
  x: number
  y: number
  width: number
  height: number
}

interface ElectronAPI {
  getSettings: () => Promise<Record<string, unknown>>
  setSettings: (settings: Record<string, unknown>) => Promise<boolean>
  onScreenshotCapture: (
    callback: (dataUrl: string, displays: DisplayBounds[], windowBounds: WindowBoundsItem[]) => void
  ) => void
  completeScreenshot: (dataUrl: string) => Promise<{ success: boolean; error?: string }>
  cancelScreenshot: () => void
  closeOverlay: () => Promise<boolean>
  removeAllListeners: (channel: string) => void
}

interface Window {
  electronAPI: ElectronAPI
}