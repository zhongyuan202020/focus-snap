/// <reference types="vite/client" />

interface DisplayInfo {
  id: number
  bounds: { x: number; y: number; width: number; height: number }
  workArea: { x: number; y: number; width: number; height: number }
  scaleFactor: number
  rotation: number
  touchSupport: string
  accelerometerSupport: string
  monochrome: boolean
  depthPerComponent: number
  colorSpace: string
  size: { width: number; height: number }
  workAreaSize: { width: number; height: number }
  internal: boolean
  primary: boolean
  displayFrequency: number
  label: string
}

interface ElectronAPI {
  getSettings: () => Promise<Record<string, unknown>>
  setSettings: (settings: Record<string, unknown>) => Promise<boolean>
  onScreenshotCapture: (callback: (dataUrl: string, displays: DisplayInfo[]) => void) => void
  completeScreenshot: (dataUrl: string) => Promise<{ success: boolean; error?: string }>
  cancelScreenshot: () => void
  closeOverlay: () => Promise<boolean>
  removeAllListeners: (channel: string) => void
}

interface Window {
  electronAPI: ElectronAPI
}
