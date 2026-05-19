import { useEffect, useState } from 'react'
import SelectionArea from './SelectionArea'

/**
 * 全屏遮罩窗口 — 截图后显示，支持选区交互
 */
export default function Overlay() {
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.electronAPI.captureScreen().then(setScreenshotUrl).catch((err) => {
      console.error('截图失败:', err)
      setError(err.message || '截图失败')
    })
  }, [])

  if (error) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black/80 text-white text-lg">
        {error}
      </div>
    )
  }

  if (!screenshotUrl) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black/80 text-white">
        正在截取屏幕...
      </div>
    )
  }

  return <SelectionArea screenshotDataUrl={screenshotUrl} />
}
