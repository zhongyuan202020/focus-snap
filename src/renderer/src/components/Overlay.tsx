import React, { useEffect } from 'react'
import { useStore } from '../store/useStore'
import CanvasEditor from './CanvasEditor'
import Toolbar from './Toolbar'

const Overlay: React.FC = () => {
  const setScreenshotDataUrl = useStore((s) => s.setScreenshotDataUrl)
  const setDisplays = useStore((s) => s.setDisplays)

  useEffect(() => {
    window.electronAPI.onScreenshotCapture((dataUrl, displays) => {
      setScreenshotDataUrl(dataUrl)
      setDisplays(displays)
    })

    return () => {
      window.electronAPI.removeAllListeners('screenshot:capture')
    }
  }, [setScreenshotDataUrl, setDisplays])

  return (
    <div className="overlay-container">
      <CanvasEditor />
      <Toolbar />
    </div>
  )
}

export default Overlay