import { useEffect, useState, useRef, useCallback } from 'react'
import type { AppSettings } from '../../../shared/types'

type ShortcutKey = 'Command' | 'Control' | 'Shift' | 'Alt'
const MODIFIERS: ShortcutKey[] = ['Command', 'Control', 'Shift', 'Alt']

export default function SettingsPanel() {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [shortcut, setShortcut] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [conflictMsg, setConflictMsg] = useState<string | null>(null)
  const [autoLaunch, setAutoLaunch] = useState(false)
  const [savePath, setSavePath] = useState('')
  const [saved, setSaved] = useState(false)
  const shortcutInputRef = useRef<HTMLDivElement>(null)

  // 加载设置
  useEffect(() => {
    window.electronAPI.getSettings().then((s) => {
      setSettings(s)
      setShortcut(s.shortcut)
      setAutoLaunch(s.autoLaunch)
      setSavePath(s.savePath)
    })
  }, [])

  // ── 快捷键录制 ──
  const handleShortcutKeyDown = useCallback((e: React.KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (e.key === 'Escape') {
      setIsRecording(false)
      return
    }

    const parts: string[] = []
    if (e.metaKey) parts.push('Command')
    if (e.ctrlKey) parts.push('Control')
    if (e.shiftKey) parts.push('Shift')
    if (e.altKey) parts.push('Alt')

    // 忽略单独按修饰键
    if (['Meta', 'Control', 'Shift', 'Alt'].includes(e.key)) return

    // 主键
    const mainKey = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key
    parts.push(mainKey)

    const accelerator = parts.join('+')
    setShortcut(accelerator)
    setIsRecording(false)

    // 冲突检测
    window.electronAPI.checkShortcutConflict(accelerator).then((taken) => {
      if (taken) {
        setConflictMsg(`⚠️ 快捷键 "${accelerator}" 已被其他应用占用`)
      } else {
        setConflictMsg(null)
      }
    })
  }, [])

  // ── 保存 ──
  const handleSave = useCallback(async () => {
    try {
      const updated = await window.electronAPI.saveSettings({
        shortcut,
        autoLaunch,
        savePath
      })
      setSettings(updated)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setConflictMsg(`保存失败: ${(err as Error).message}`)
    }
  }, [shortcut, autoLaunch, savePath])

  // ── 选择文件夹 ──
  const handleSelectFolder = useCallback(async () => {
    // 先用 saveToFile 路径的逻辑，实际用 dialog.showOpenDialog
    // 这里通过 IPC 选择文件夹
    try {
      const result = await window.electronAPI.selectFolder()
      if (result) {
        setSavePath(result)
      }
    } catch {
      // 静默失败
    }
  }, [])

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        加载中...
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100 p-6">
      <h1 className="text-lg font-bold mb-6">Focus Snap 设置</h1>

      {/* 快捷键 */}
      <Section title="截图快捷键">
        <div
          ref={shortcutInputRef}
          tabIndex={0}
          className={`
            w-full px-3 py-2 rounded border text-sm outline-none cursor-pointer
            ${isRecording
              ? 'border-blue-500 bg-blue-500/10 text-blue-300'
              : 'border-gray-600 bg-gray-800 text-gray-100 hover:border-gray-500'
            }
          `}
          onClick={() => {
            setIsRecording(true)
            setConflictMsg(null)
          }}
          onKeyDown={handleShortcutKeyDown}
          onBlur={() => setIsRecording(false)}
        >
          {isRecording ? '按下快捷键组合...' : shortcut}
        </div>
        {conflictMsg && (
          <p className="text-yellow-400 text-xs mt-1">{conflictMsg}</p>
        )}
        <p className="text-gray-500 text-xs mt-1">
          点击输入框，然后按下你想要的快捷键组合
        </p>
      </Section>

      {/* 开机自启 */}
      <Section title="开机自启">
        <label className="flex items-center gap-3 cursor-pointer">
          <div
            className={`w-10 h-5 rounded-full transition-colors relative ${autoLaunch ? 'bg-blue-500' : 'bg-gray-600'}`}
            onClick={() => setAutoLaunch(!autoLaunch)}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${autoLaunch ? 'translate-x-5' : 'translate-x-0.5'}`}
            />
          </div>
          <span className="text-sm text-gray-300">
            登录时自动启动 Focus Snap
          </span>
        </label>
      </Section>

      {/* 保存路径 */}
      <Section title="保存路径">
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={savePath || '未设置（使用系统默认图片文件夹）'}
            className="flex-1 px-3 py-2 rounded border border-gray-600 bg-gray-800 text-sm text-gray-300 cursor-default"
          />
          <button
            className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 text-sm text-white transition-colors whitespace-nowrap"
            onClick={handleSelectFolder}
          >
            选择文件夹
          </button>
        </div>
      </Section>

      {/* 保存按钮 */}
      <div className="mt-auto pt-6 flex items-center gap-3">
        <button
          className="px-6 py-2 rounded bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium transition-colors"
          onClick={handleSave}
        >
          保存设置
        </button>
        {saved && (
          <span className="text-green-400 text-sm">✓ 已保存</span>
        )}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-sm font-medium text-gray-400 mb-2">{title}</h2>
      {children}
    </div>
  )
}
