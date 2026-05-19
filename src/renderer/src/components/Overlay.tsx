import { useEffect, useRef, useState, useCallback } from 'react'
import SelectionArea from './SelectionArea'
import AnnotationCanvas from './AnnotationCanvas'
import Toolbar from './Toolbar'
import { useHistory } from '../hooks/useHistory'
import { compositeFinalImage } from '../utils/drawing'
import type { Rect } from '../types/annotations'
import type { ToolType, Annotation } from '../types/annotations'

function formatTimestamp(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
}

export default function Overlay() {
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null)
  const [sourceData, setSourceData] = useState<ImageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectionRect, setSelectionRect] = useState<Rect | null>(null)

  const [currentTool, setCurrentTool] = useState<ToolType | null>(null)
  const [color, setColor] = useState('#FF0000')
  const [thickness, setThickness] = useState(2)

  const history = useHistory()

  // 从主进程获取截图数据（仅用于最终合成 + 马赛克，不显示）
  useEffect(() => {
    window.electronAPI.getCapturedScreenshot().then((url) => {
      if (!url) { setError('未获取到截图数据'); return }
      setScreenshotUrl(url)

      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0)
          setSourceData(ctx.getImageData(0, 0, img.width, img.height))
        }
      }
      img.src = url
    }).catch((err) => {
      setError(err.message || '截图加载失败')
    })
  }, [])

  // ── 键盘快捷键 ──
  const handleConfirm = useCallback(async () => {
    if (!selectionRect || !screenshotUrl) return
    try {
      const dataUrl = await compositeFinalImage(screenshotUrl, history.annotations, selectionRect, sourceData)
      await window.electronAPI.saveToClipboard(dataUrl)
      await window.electronAPI.closeOverlay()
    } catch (err) {
      console.error('确认截图失败:', err)
    }
  }, [selectionRect, screenshotUrl, history.annotations, sourceData])

  const handleCancel = useCallback(() => {
    window.electronAPI.closeOverlay()
  }, [])

  const handleSave = useCallback(async () => {
    if (!selectionRect || !screenshotUrl) return
    try {
      const dataUrl = await compositeFinalImage(screenshotUrl, history.annotations, selectionRect, sourceData)
      let defaultPath: string | undefined
      try {
        const settings = await window.electronAPI.getSettings()
        if (settings.savePath) {
          defaultPath = `${settings.savePath}/FocusSnap_${formatTimestamp()}.png`
        }
      } catch {}
      await window.electronAPI.saveToFile(dataUrl, defaultPath)
    } catch (err) {
      console.error('保存截图失败:', err)
    }
  }, [selectionRect, screenshotUrl, history.annotations, sourceData])

  const handleDoubleClick = useCallback(() => { handleConfirm() }, [handleConfirm])

  const confirmRef = useRef(handleConfirm)
  const cancelRef = useRef(handleCancel)
  const saveRef = useRef(handleSave)
  confirmRef.current = handleConfirm
  cancelRef.current = handleCancel
  saveRef.current = handleSave

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey
      if (isCtrlOrCmd && e.key === 'z' && !e.shiftKey) { e.preventDefault(); history.undo(); return }
      if (isCtrlOrCmd && e.key === 'z' && e.shiftKey) { e.preventDefault(); history.redo(); return }
      if (e.key === 'Escape') { e.preventDefault(); cancelRef.current(); return }
      if (e.key === 'Enter') { e.preventDefault(); confirmRef.current(); return }
      if (isCtrlOrCmd && e.key === 's') { e.preventDefault(); saveRef.current(); return }

      const toolMap: Record<string, ToolType> = {
        r: 'rectangle', o: 'ellipse', a: 'arrow', p: 'freehand',
        t: 'text', m: 'mosaic', b: 'blur'
      }
      const tool = toolMap[e.key.toLowerCase()]
      if (tool) setCurrentTool((prev) => (prev === tool ? null : tool))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [history])

  const handleAnnotationComplete = useCallback((ann: Annotation) => {
    history.push([...history.annotations, ann])
  }, [history])

  if (error) {
    return <div className="fixed inset-0 flex items-center justify-center bg-black/80 text-white text-lg">{error}</div>
  }

  return (
    <div className="fixed inset-0">
      {/* 底层：暗色蒙层 + 选区（窗口透明，透过能看到真实桌面） */}
      <SelectionArea
        onSelectionChange={setSelectionRect}
        onDoubleClick={handleDoubleClick}
      />

      {/* 中间层：标注（仅在选区范围内绘制） */}
      <AnnotationCanvas
        annotations={history.annotations}
        currentTool={currentTool}
        color={color}
        thickness={thickness}
        sourceImageData={sourceData}
        selectionRect={selectionRect}
        onAnnotationComplete={handleAnnotationComplete}
      />

      {/* 顶层：工具栏 */}
      <Toolbar
        currentTool={currentTool}
        color={color}
        thickness={thickness}
        selectionRect={selectionRect}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onToolChange={setCurrentTool}
        onColorChange={setColor}
        onThicknessChange={setThickness}
        onUndo={() => history.undo()}
        onRedo={() => history.redo()}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        onSave={handleSave}
      />
    </div>
  )
}
