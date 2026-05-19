import { useRef, useEffect, useCallback, useState } from 'react'
import type { Annotation, PendingAnnotation, ToolType } from '../types/annotations'
import { drawAnnotation, drawPendingAnnotation } from '../utils/drawing'

interface AnnotationCanvasProps {
  annotations: Annotation[]
  currentTool: ToolType | null
  color: string
  thickness: number
  sourceImageData: ImageData | null
  /** 选区矩形（标注仅在选区内生效） */
  selectionRect: { x: number; y: number; width: number; height: number } | null
  onAnnotationComplete: (ann: Annotation) => void
}

export default function AnnotationCanvas({
  annotations,
  currentTool,
  color,
  thickness,
  sourceImageData,
  selectionRect,
  onAnnotationComplete
}: AnnotationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pendingRef = useRef<PendingAnnotation | null>(null)
  const animRef = useRef<number>(0)
  const [textInput, setTextInput] = useState<{ x: number; y: number } | null>(null)
  const textValueRef = useRef('')

  let lastId = useRef(0)
  const nextId = useCallback(() => {
    lastId.current += 1
    return `ann-${lastId.current}`
  }, [])

  /** 绘制全部标注 */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 清空
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // 保存 sourceData 供马赛克/模糊使用
    if (sourceImageData) {
      ;(ctx.canvas as any).__sourceImageData = sourceImageData
    }

    // 用选区裁剪
    if (selectionRect) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(selectionRect.x, selectionRect.y, selectionRect.width, selectionRect.height)
      ctx.clip()
    }

    // 绘制已完成标注
    for (const ann of annotations) {
      drawAnnotation(ctx, ann)
    }

    // 绘制进行中的标注
    if (pendingRef.current) {
      drawPendingAnnotation(ctx, pendingRef.current, sourceImageData ?? undefined)
    }

    if (selectionRect) {
      ctx.restore()
    }
  }, [annotations, sourceImageData, selectionRect])

  /** 请求重绘 */
  const requestDraw = useCallback(() => {
    cancelAnimationFrame(animRef.current)
    animRef.current = requestAnimationFrame(draw)
  }, [draw])

  // 标注变化时重绘
  useEffect(() => {
    requestDraw()
  }, [requestDraw])

  useEffect(() => {
    return () => cancelAnimationFrame(animRef.current)
  }, [])

  // ── 鼠标事件 ──

  const getPos = (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => ({
    x: e.nativeEvent.offsetX,
    y: e.nativeEvent.offsetY
  })

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!currentTool) return
    const pos = getPos(e)

    // 文字工具特殊处理
    if (currentTool === 'text') {
      setTextInput(pos)
      return
    }

    pendingRef.current = {
      type: currentTool,
      color,
      thickness,
      startPoint: pos,
      currentPoint: pos,
      path: currentTool === 'freehand' || currentTool === 'mosaic' || currentTool === 'blur'
        ? [pos]
        : undefined
    }
    requestDraw()
  }, [currentTool, color, thickness, requestDraw])

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const pending = pendingRef.current
    if (!pending) return
    const pos = getPos(e)
    pending.currentPoint = pos

    if (pending.path) {
      pending.path.push(pos)
    }

    requestDraw()
  }, [requestDraw])

  const handleMouseUp = useCallback(() => {
    const pending = pendingRef.current
    if (!pending) return

    const ann: Annotation = {
      id: nextId(),
      type: pending.type,
      color: pending.color,
      thickness: pending.thickness,
      points: pending.type === 'rectangle' || pending.type === 'ellipse' || pending.type === 'arrow'
        ? [pending.startPoint, pending.currentPoint]
        : pending.path ?? [pending.startPoint],
      text: pending.text
    }

    pendingRef.current = null
    onAnnotationComplete(ann)
    requestDraw()
  }, [nextId, onAnnotationComplete, requestDraw])

  // ── 文字输入提交 ──
  const handleTextSubmit = useCallback((text: string) => {
    if (!textInput || !text.trim()) {
      setTextInput(null)
      return
    }

    const ann: Annotation = {
      id: nextId(),
      type: 'text',
      color,
      thickness,
      points: [textInput],
      text: text.trim()
    }

    onAnnotationComplete(ann)
    setTextInput(null)
    textValueRef.current = ''
    requestDraw()
  }, [textInput, color, thickness, nextId, onAnnotationComplete, requestDraw])

  const hasActiveTool = currentTool !== null

  return (
    <>
      <canvas
        ref={canvasRef}
        className="fixed inset-0"
        style={{ pointerEvents: hasActiveTool ? 'auto' : 'none' }}
        width={window.screen.width}
        height={window.screen.height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      {/* 文字输入浮层 */}
      {textInput && (
        <TextInputOverlay
          x={textInput.x}
          y={textInput.y}
          onSubmit={handleTextSubmit}
          onCancel={() => setTextInput(null)}
        />
      )}
    </>
  )
}

/** 文字输入组件 */
function TextInputOverlay({
  x,
  y,
  onSubmit,
  onCancel
}: {
  x: number
  y: number
  onSubmit: (text: string) => void
  onCancel: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSubmit(inputRef.current?.value ?? '')
    }
    if (e.key === 'Escape') {
      onCancel()
    }
  }

  return (
    <input
      ref={inputRef}
      className="fixed bg-transparent border border-red-500 text-red-500 text-sm outline-none px-1"
      style={{ left: x, top: y, minWidth: 60, fontFamily: 'sans-serif', fontSize: '14px' }}
      onKeyDown={handleKeyDown}
      onBlur={() => onSubmit(inputRef.current?.value ?? '')}
    />
  )
}
