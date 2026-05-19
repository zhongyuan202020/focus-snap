import { useRef, useEffect, useCallback, useState } from 'react'
import {
  type Rect,
  type SelectionStatus,
  type HandlePosition,
  normalizeRect,
  hitTestSelection,
  adjustRect
} from '../hooks/useSelection'

interface SelectionAreaProps {
  onSelectionChange?: (rect: Rect | null) => void
  onDoubleClick?: () => void
}

export default function SelectionArea({ onSelectionChange, onDoubleClick }: SelectionAreaProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animFrameRef = useRef<number>(0)

  // 选区状态
  const statusRef = useRef<SelectionStatus>('idle')
  const rectRef = useRef<Rect | null>(null)
  const startPointRef = useRef<{ x: number; y: number } | null>(null)
  const handleRef = useRef<HandlePosition>('outside')
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const dragStartRectRef = useRef<Rect | null>(null)

  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null)

  /** 绘制暗色蒙层 + 选区 */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height
    const rect = rectRef.current

    // 清空
    ctx.clearRect(0, 0, w, h)

    if (rect) {
      const { x, y, width, height } = rect

      // 用 clip evenodd 制造"全屏 - 选区"蒙版
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, w, h)
      ctx.rect(x, y, width, height)
      ctx.clip('evenodd')
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
      ctx.fillRect(0, 0, w, h)
      ctx.restore()

      // 选区边框
      ctx.save()
      ctx.strokeStyle = '#00BFFF'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 3])
      ctx.strokeRect(x, y, width, height)

      // 调整手柄
      ctx.setLineDash([])
      ctx.fillStyle = '#00BFFF'
      const handles = [
        { x, y },
        { x: x + width, y },
        { x, y: y + height },
        { x: x + width, y: y + height },
        { x: x + width / 2, y },
        { x: x + width / 2, y: y + height },
        { x, y: y + height / 2 },
        { x: x + width, y: y + height / 2 }
      ]
      for (const hp of handles) {
        ctx.fillRect(hp.x - 4, hp.y - 4, 8, 8)
      }
      ctx.restore()

      setDimensions({ w: Math.round(width), h: Math.round(height) })
    } else {
      // 无选区：全屏暗色蒙层
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
      ctx.fillRect(0, 0, w, h)
      setDimensions(null)
    }
  }, [])

  const requestDraw = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current)
    animFrameRef.current = requestAnimationFrame(draw)
  }, [draw])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = window.screen.width
    canvas.height = window.screen.height
    draw()
  }, [draw])

  useEffect(() => {
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [])

  // ── 鼠标事件 ──
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const px = e.nativeEvent.offsetX
    const py = e.nativeEvent.offsetY
    lastMouseRef.current = { x: px, y: py }

    const rect = rectRef.current

    if (!rect) {
      statusRef.current = 'selecting'
      startPointRef.current = { x: px, y: py }
      rectRef.current = { x: px, y: py, width: 0, height: 0 }
      return
    }

    const hit = hitTestSelection(px, py, rect)

    if (hit === 'outside') {
      rectRef.current = null
      statusRef.current = 'selecting'
      startPointRef.current = { x: px, y: py }
      rectRef.current = { x: px, y: py, width: 0, height: 0 }
      onSelectionChange?.(null)
      return
    }

    if (hit === 'inside') {
      statusRef.current = 'moving'
      dragStartRectRef.current = { ...rect }
      return
    }

    statusRef.current = 'adjusting'
    handleRef.current = hit
    dragStartRectRef.current = { ...rect }
  }, [onSelectionChange])

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const px = e.nativeEvent.offsetX
    const py = e.nativeEvent.offsetY
    const canvas = canvasRef.current
    if (!canvas) return

    const status = statusRef.current
    const rect = rectRef.current

    let cursor = 'crosshair'
    if (status === 'idle' || status === 'locked') {
      if (rect) {
        const hit = hitTestSelection(px, py, rect)
        switch (hit) {
          case 'inside': cursor = 'move'; break
          case 'top-left': case 'bottom-right': cursor = 'nwse-resize'; break
          case 'top-right': case 'bottom-left': cursor = 'nesw-resize'; break
          case 'top': case 'bottom': cursor = 'ns-resize'; break
          case 'left': case 'right': cursor = 'ew-resize'; break
          default: cursor = 'crosshair'
        }
      }
    }
    canvas.style.cursor = cursor

    if (status === 'selecting') {
      const start = startPointRef.current
      if (!start) return
      rectRef.current = normalizeRect({
        x: start.x, y: start.y,
        width: px - start.x, height: py - start.y
      })
      requestDraw()
      return
    }

    if (status === 'moving' && dragStartRectRef.current) {
      const dx = px - lastMouseRef.current.x
      const dy = py - lastMouseRef.current.y
      const sr = dragStartRectRef.current
      rectRef.current = { x: sr.x + dx, y: sr.y + dy, width: sr.width, height: sr.height }
      requestDraw()
      return
    }

    if (status === 'adjusting' && dragStartRectRef.current && handleRef.current !== 'outside') {
      const dx = px - lastMouseRef.current.x
      const dy = py - lastMouseRef.current.y
      rectRef.current = adjustRect(dragStartRectRef.current, handleRef.current, dx, dy)
      requestDraw()
      return
    }

    if (status === 'locked' || status === 'idle') {
      lastMouseRef.current = { x: px, y: py }
    }
  }, [requestDraw])

  const handleMouseUp = useCallback((_e: React.MouseEvent<HTMLCanvasElement>) => {
    const status = statusRef.current
    const rect = rectRef.current

    if (status === 'selecting' && rect) {
      if (rect.width < 5 && rect.height < 5) {
        rectRef.current = null
        statusRef.current = 'idle'
        onSelectionChange?.(null)
        requestDraw()
        return
      }
      statusRef.current = 'locked'
      onSelectionChange?.(rect)
      requestDraw()
      return
    }

    if (status === 'moving' || status === 'adjusting') {
      statusRef.current = 'locked'
      dragStartRectRef.current = null
      if (rect) onSelectionChange?.(rect)
      requestDraw()
      return
    }

    statusRef.current = 'idle'
  }, [onSelectionChange, requestDraw])

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed inset-0"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={onDoubleClick}
        onMouseLeave={handleMouseUp}
      />
      {dimensions && (
        <div
          className="fixed bg-black/70 text-white text-xs px-2 py-1 rounded pointer-events-none select-none"
          style={{
            left: (rectRef.current?.x ?? 0) + (rectRef.current?.width ?? 0) + 6,
            top: (rectRef.current?.y ?? 0) + (rectRef.current?.height ?? 0) + 6
          }}
        >
          {dimensions.w} × {dimensions.h}
        </div>
      )}
    </>
  )
}
