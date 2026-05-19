import { useEffect, useRef, useState, useCallback } from 'react'
import SelectionArea from './SelectionArea'
import AnnotationCanvas from './AnnotationCanvas'
import { useHistory } from '../hooks/useHistory'
import type { Rect } from '../types/annotations'
import type { ToolType } from '../types/annotations'

/**
 * 全屏遮罩窗口
 * 管理：截图加载 → 选区交互 → 标注绘制 → 确认/取消
 */
export default function Overlay() {
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null)
  const [sourceData, setSourceData] = useState<ImageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectionRect, setSelectionRect] = useState<Rect | null>(null)

  // 工具状态（Phase 4 由 Toolbar 控制）
  const [currentTool, setCurrentTool] = useState<ToolType | null>(null)
  const [color] = useState('#FF0000')
  const [thickness] = useState(2)

  // 标注历史
  const history = useHistory()
  const imgRef = useRef<HTMLImageElement | null>(null)

  // 加载截图
  useEffect(() => {
    window.electronAPI.captureScreen().then((url) => {
      setScreenshotUrl(url)

      // 加载图片到内存，提取 ImageData 供马赛克/模糊使用
      const img = new Image()
      img.onload = () => {
        imgRef.current = img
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
      setError(err.message || '截图失败')
    })
  }, [])

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey

      // 撤销
      if (isCtrlOrCmd && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        const prev = history.undo()
        if (prev) {
          // useHistory 已更新 state
        }
      }

      // 重做
      if (isCtrlOrCmd && e.key === 'z' && e.shiftKey) {
        e.preventDefault()
        history.redo()
      }

      // 取消
      if (e.key === 'Escape') {
        e.preventDefault()
        window.electronAPI.closeOverlay()
      }

      // 工具快捷键
      const toolMap: Record<string, ToolType> = {
        'r': 'rectangle',
        'o': 'ellipse',
        'a': 'arrow',
        'p': 'freehand',
        't': 'text',
        'm': 'mosaic',
        'b': 'blur'
      }
      const tool = toolMap[e.key.toLowerCase()]
      if (tool) {
        setCurrentTool((prev) => prev === tool ? null : tool)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [history])

  const handleAnnotationComplete = useCallback((ann: any) => {
    history.push([...history.annotations, ann])
  }, [history])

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
      />

      {/* 顶层：标注层 */}
      <AnnotationCanvas
        annotations={history.annotations}
        currentTool={currentTool}
        color={color}
        thickness={thickness}
        sourceImageData={sourceData}
        selectionRect={selectionRect}
        onAnnotationComplete={handleAnnotationComplete}
      />
    </div>
  )
}
