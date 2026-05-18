import Store from 'electron-store'

interface Settings {
  shortcut: string
  saveToLocal: boolean
  savePath: string
}

const DEFAULT_SETTINGS: Settings = {
  shortcut: 'CommandOrControl+Shift+A',
  saveToLocal: false,
  savePath: ''
}

const store = new Store<Settings>({
  name: 'config',
  defaults: DEFAULT_SETTINGS
})

export function getSettings(): Settings {
  try {
    return {
      shortcut: store.get('shortcut'),
      saveToLocal: store.get('saveToLocal'),
      savePath: store.get('savePath')
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function setSettings(settings: Partial<Settings>): void {
  try {
    if (settings.shortcut !== undefined) {
      store.set('shortcut', settings.shortcut)
    }
    if (settings.saveToLocal !== undefined) {
      store.set('saveToLocal', settings.saveToLocal)
    }
    if (settings.savePath !== undefined) {
      store.set('savePath', settings.savePath)
    }
  } catch {
    // Silently fail on write errors
  }
}

export { DEFAULT_SETTINGS }
export type { Settings }