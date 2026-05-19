import Store from 'electron-store'
import { AppSettings, DEFAULT_SETTINGS } from '../shared/types'

const store = new Store<AppSettings>({
  defaults: DEFAULT_SETTINGS
})

export function getSettings(): AppSettings {
  return {
    shortcut: store.get('shortcut'),
    autoLaunch: store.get('autoLaunch'),
    savePath: store.get('savePath')
  }
}

export function setSettings(partial: Partial<AppSettings>): AppSettings {
  for (const [key, value] of Object.entries(partial)) {
    ;(store as any).set(key, value)
  }
  return getSettings()
}

export function getShortcut(): string {
  return store.get('shortcut')
}
