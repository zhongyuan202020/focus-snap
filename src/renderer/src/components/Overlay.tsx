import React, { useEffect } from 'react'
import { useStore } from '../store/useStore'
import SelectionOverlay from './SelectionOverlay'
import CanvasEditor from './CanvasEditor'
import Toolbar from './Toolbar'

const Overlay: React.FC = () => {
  const setScreenshotDataUrl = useStore((s) => s.setScreenshotDataUrl)
  const setDisplays = useStore((s) => s.setDisplays)
  const setWindowBounds = useStore((s) => s.setWindowBounds)
  const phase = useStore((s) => s.phase)

  useEffect(() => {
    window.electronAPI.onScreenshotCapture((dataUrl, displays, windowBounds) => {
      setScreenshotDataUrl(dataUrl)
      setDisplays(displays)
      setWindowBounds(windowBounds)
    })

    return () => {
      window.electronAPI.removeAllListeners('screenshot:capture')
    }
  }, [setScreenshotDataUrl, setDisplays, setWindowBounds])

  return (
    <>
      {phase === 'selection' ? (
        <SelectionOverlay />
      ) : (
        <div className="editing-container">
          <CanvasEditor />
          <Toolbar />
        </div>
      )}
    </>
  )
}

export default Overlay