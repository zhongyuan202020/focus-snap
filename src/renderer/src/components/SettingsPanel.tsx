import React, { useEffect, useState } from 'react'
import { useStore } from '../store/useStore'

const SettingsPanel: React.FC = () => {
  const [shortcut, setShortcut] = useState('CommandOrControl+Shift+A')
  const [saveToLocal, setSaveToLocal] = useState(false)
  const [savePath, setSavePath] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const settings = await window.electronAPI.getSettings()
      setShortcut((settings.shortcut as string) || 'CommandOrControl+Shift+A')
      setSaveToLocal((settings.saveToLocal as boolean) || false)
      setSavePath((settings.savePath as string) || '')
    } catch (error) {
      console.error('Failed to load settings:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      await window.electronAPI.setSettings({
        shortcut,
        saveToLocal,
        savePath
      })
      alert('设置已保存')
    } catch (error) {
      console.error('Failed to save settings:', error)
    }
  }

  const handleShortcutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setShortcut(e.target.value)
  }

  if (isLoading) {
    return (
      <div className="settings-container">
        <div className="loading-text">正在加载设置...</div>
      </div>
    )
  }

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h1 className="settings-title">FocusSnap 设置</h1>
        <p className="settings-subtitle">配置截图快捷键和行为</p>
      </div>

      <div className="settings-body">
        {/* Shortcut */}
        <div className="settings-item">
          <label className="settings-label">截图快捷键</label>
          <p className="settings-description">按下快捷键启动截图</p>
          <input
            type="text"
            className="settings-input"
            value={shortcut}
            onChange={handleShortcutChange}
            placeholder="例如: CommandOrControl+Shift+A"
          />
          <p className="settings-hint">
            支持的修饰键: Command, Control, Shift, Option, Alt
          </p>
        </div>

        {/* Save to local */}
        <div className="settings-item">
          <div className="settings-row">
            <div>
              <label className="settings-label">保存到本地</label>
              <p className="settings-description">截图确认后自动弹出保存对话框</p>
            </div>
            <label className="toggle">
              <input
                type="checkbox"
                checked={saveToLocal}
                onChange={(e) => setSaveToLocal(e.target.checked)}
              />
              <span className="toggle-slider" />
            </label>
          </div>
        </div>
      </div>

      <div className="settings-footer">
        <button className="action-btn confirm-btn" onClick={handleSave}>
          保存设置
        </button>
      </div>
    </div>
  )
}

export default SettingsPanel