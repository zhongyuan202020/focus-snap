import { useEffect, useRef, useState, useCallback } from 'react'
import SelectionArea from './SelectionArea'
import AnnotationCanvas from './AnnotationCanvas'
import Toolbar from './Toolbar'
import { useHistory } from '../hooks/useHistory'
import { compositeFinalImage } from '../utils/drawing'

function formatTimestamp(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
}
import type { Rect } from '../types/annotations'
import type { ToolType, Annotation } from '../types/annotations'

/**
 * 全屏遮罩窗口
 * 管理：截图加载 → 选区交互 → 标注绘制 → 工具栏 → 确认/取消
 */
export default function Overlay() {
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null)
  const [sourceData, setSourceData] = useState<ImageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectionRect, setSelectionRect] = useState<Rect | null>(null)

  // 工具状态
  const [currentTool, setCurrentTool] = useState<ToolType | null>(null)
  const [color, setColor] = useState('#FF0000')
  const [thickness, setThickness] = useState(2)

  // 标注历史
  const history = useHistory()
  const undoRef = useRef(history.undo)
  const redoRef = useRef(history.redo)
  const canUndoRef = useRef(history.canUndo)
  const canRedoRef = useRef(history.canRedo)
  undoRef.current = history.undo
  redoRef.current = history.redo
  canUndoRef.current = history.canUndo
  canRedoRef.current = history.canRedo

  // 通过 IPC 读取主进程暂存的截图数据
  useEffect(() => {
    window.electronAPI.getCapturedScreenshot().then((url) => {
      if (!url) {
        setError('未接收到截图数据')
        return
      }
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

  // ── 操作处理器（用 ref 避免键盘事件闭包过期） ──
  const handleConfirm = useCallback(async () => {
    if (!selectionRect || !screenshotUrl) return

    try {
      const dataUrl = await compositeFinalImage(
        screenshotUrl,
        history.annotations,
        selectionRect,
        sourceData
      )
      await window.electronAPI.saveToClipboard(dataUrl)
      await window.electronAPI.closeOverlay()
    } catch (err) {
      console.error('确认截图失败:', err)
    }
  }, [selectionRect, screenshotUrl, history.annotations, sourceData])

  const handleDoubleClick = useCallback(() => {
    handleConfirm()
  }, [handleConfirm])

  const handleCancel = useCallback(() => {
    window.electronAPI.closeOverlay()
  }, [])

  const handleSave = useCallback(async () => {
    if (!selectionRect || !screenshotUrl) return

    try {
      const dataUrl = await compositeFinalImage(
        screenshotUrl,
        history.annotations,
        selectionRect,
        sourceData
      )

      // 获取设置中的自定义保存路径
      let defaultPath: string | undefined
      try {
        const settings = await window.electronAPI.getSettings()
        if (settings.savePath) {
          defaultPath = `${settings.savePath}/FocusSnap_${formatTimestamp()}.png`
        }
      } catch {
        // 忽略，使用系统默认路径
      }

      await window.electronAPI.saveToFile(dataUrl, defaultPath)
      // 保存后不关闭，继续编辑
    } catch (err) {
      console.error('保存截图失败:', err)
    }
  }, [selectionRect, screenshotUrl, history.annotations, sourceData])

  const confirmRef = useRef(handleConfirm)
  const cancelRef = useRef(handleCancel)
  const saveRef = useRef(handleSave)
  const doubleClickRef = useRef(handleDoubleClick)
  confirmRef.current = handleConfirm
  cancelRef.current = handleCancel
  saveRef.current = handleSave
  doubleClickRef.current = handleDoubleClick

  // ── 键盘快捷键 ──
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey

      if (isCtrlOrCmd && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undoRef.current()
        return
      }
      if (isCtrlOrCmd && e.key === 'z' && e.shiftKey) {
        e.preventDefault()
        redoRef.current()
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        cancelRef.current()
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        confirmRef.current()
        return
      }
      if (isCtrlOrCmd && e.key === 's') {
        e.preventDefault()
        saveRef.current()
        return
      }

      // 工具快捷键
      const toolMap: Record<string, ToolType> = {
        r: 'rectangle',
        o: 'ellipse',
        a: 'arrow',
        p: 'freehand',
        t: 'text',
        m: 'mosaic',
        b: 'blur'
      }
      const tool = toolMap[e.key.toLowerCase()]
      if (tool) {
        setCurrentTool((prev) => (prev === tool ? null : tool))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // ── 标注完成处理器 ──
  const handleAnnotationComplete = useCallback((ann: Annotation) => {
    history.push([...history.annotations, ann])
  }, [history])

  const handleToolChange = useCallback((tool: ToolType | null) => {
    setCurrentTool(tool)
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

  return (
    <div className="fixed inset-0">
      {/* 底层：截图 + 选区 */}
      <SelectionArea
        screenshotDataUrl={screenshotUrl}
        onSelectionChange={setSelectionRect}
        onDoubleClick={handleDoubleClick}
      />

      {/* 中间层：标注 */}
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
        onToolChange={handleToolChange}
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
