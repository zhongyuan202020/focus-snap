import React, { useRef, useEffect, useCallback } from 'react'
import { useStore, ToolType } from '../store/useStore'

const CanvasEditor: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasBackupRef = useRef<ImageData | null>(null)

  const screenshotDataUrl = useStore((s) => s.screenshotDataUrl)
  const selectionStart = useStore((s) => s.selectionStart)
  const selectionEnd = useStore((s) => s.selectionEnd)
  const setSelectionStart = useStore((s) => s.setSelectionStart)
  const setSelectionEnd = useStore((s) => s.setSelectionEnd)
  const setCropArea = useStore((s) => s.setCropArea)
  const activeTool = useStore((s) => s.activeTool)
  const annotations = useStore((s) => s.annotations)
  const addAnnotation = useStore((s) => s.addAnnotation)
  const updateAnnotation = useStore((s) => s.updateAnnotation)
  const isDrawing = useStore((s) => s.isDrawing)
  const setIsDrawing = useStore((s) => s.setIsDrawing)
  const currentAnnotation = useStore((s) => s.currentAnnotation)
  const setCurrentAnnotation = useStore((s) => s.setCurrentAnnotation)
  const strokeColor = useStore((s) => s.strokeColor)
  const strokeWidth = useStore((s) => s.strokeWidth)
  const fontSize = useStore((s) => s.fontSize)
  const viewportOffset = useStore((s) => s.viewportOffset)
  const viewportScale = useStore((s) => s.viewportScale)
  const undoAnnotation = useStore((s) => s.undoAnnotation)

  const screenshotImageRef = useRef<HTMLImageElement | null>(null)

  // Load screenshot
  useEffect(() => {
    if (!screenshotDataUrl) return

    const img = new Image()
    img.onload = () => {
      screenshotImageRef.current = img
      drawCanvas()
    }
    img.src = screenshotDataUrl
  }, [screenshotDataUrl])

  // Draw main canvas
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = screenshotImageRef.current
    if (!img) return

    canvas.width = img.width
    canvas.height = img.height
    ctx.drawImage(img, 0, 0)

    // Draw annotations
    annotations.forEach((annotation) => {
      drawAnnotation(ctx, annotation)
    })

    // Draw selection rectangle
    if (selectionStart && selectionEnd) {
      const x = Math.min(selectionStart.x, selectionEnd.x)
      const y = Math.min(selectionStart.y, selectionEnd.y)
      const w = Math.abs(selectionEnd.x - selectionStart.x)
      const h = Math.abs(selectionEnd.y - selectionStart.y)

      ctx.strokeStyle = '#00aaff'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])
      ctx.strokeRect(x, y, w, h)
      ctx.setLineDash([])

      // Semi-transparent overlay outside selection
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
      ctx.fillRect(0, 0, img.width, y)
      ctx.fillRect(0, y + h, img.width, img.height - y - h)
      ctx.fillRect(0, y, x, h)
      ctx.fillRect(x + w, y, img.width - x - w, h)
    }
  }, [annotations, selectionStart, selectionEnd])

  useEffect(() => {
    drawCanvas()
  }, [drawCanvas])

  // Draw a single annotation
  const drawAnnotation = (ctx: CanvasRenderingContext2D, annotation: any) => {
    ctx.strokeStyle = annotation.color
    ctx.lineWidth = annotation.lineWidth
    ctx.fillStyle = annotation.color

    switch (annotation.type) {
      case 'rect':
        ctx.strokeRect(annotation.x, annotation.y, annotation.width, annotation.height)
        break
      case 'ellipse': {
        ctx.beginPath()
        ctx.ellipse(
          annotation.x + annotation.width / 2,
          annotation.y + annotation.height / 2,
          Math.abs(annotation.width / 2),
          Math.abs(annotation.height / 2),
          0,
          0,
          Math.PI * 2
        )
        ctx.stroke()
        break
      }
      case 'arrow': {
        const angle = Math.atan2(annotation.height, annotation.width)
        const headLength = 15

        ctx.beginPath()
        ctx.moveTo(annotation.x, annotation.y)
        ctx.lineTo(annotation.x + annotation.width, annotation.y + annotation.height)
        ctx.stroke()

        // Arrow head
        ctx.beginPath()
        ctx.moveTo(annotation.x + annotation.width, annotation.y + annotation.height)
        ctx.lineTo(
          annotation.x + annotation.width - headLength * Math.cos(angle - Math.PI / 6),
          annotation.y + annotation.height - headLength * Math.sin(angle - Math.PI / 6)
        )
        ctx.lineTo(
          annotation.x + annotation.width - headLength * Math.cos(angle + Math.PI / 6),
          annotation.y + annotation.height - headLength * Math.sin(angle + Math.PI / 6)
        )
        ctx.closePath()
        ctx.fill()
        break
      }
      case 'text': {
        ctx.font = `${annotation.fontSize || 16}px sans-serif`
        ctx.fillText(annotation.text || '', annotation.x, annotation.y)
        break
      }
      case 'mosaic': {
        const mosaicSize = 8
        const left = Math.min(annotation.x, annotation.x + annotation.width)
        const top = Math.min(annotation.y, annotation.y + annotation.height)
        const w = Math.abs(annotation.width)
        const h = Math.abs(annotation.height)

        for (let mx = left; mx < left + w; mx += mosaicSize) {
          for (let my = top; my < top + h; my += mosaicSize) {
            const imageData = ctx.getImageData(mx, my, 1, 1)
            ctx.fillStyle = `rgb(${imageData.data[0]}, ${imageData.data[1]}, ${imageData.data[2]})`
            ctx.fillRect(mx, my, mosaicSize, mosaicSize)
          }
        }
        break
      }
    }
  }

  // Get mouse position relative to canvas
  const getCanvasPos = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }

    const rect = canvas.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    }
  }

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool === 'select') return

    const pos = getCanvasPos(e.clientX, e.clientY)
    setSelectionStart(pos)
    setSelectionEnd(pos)
    setIsDrawing(true)

    const newAnnotation = {
      id: '',
      type: activeTool as ToolType,
      x: pos.x,
      y: pos.y,
      width: 0,
      height: 0,
      color: strokeColor,
      lineWidth: strokeWidth,
      fontSize: fontSize
    }
    setCurrentAnnotation(newAnnotation)
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !selectionStart) return

    const pos = getCanvasPos(e.clientX, e.clientY)
    setSelectionEnd(pos)

    if (currentAnnotation) {
      setCurrentAnnotation({
        ...currentAnnotation,
        width: pos.x - currentAnnotation.x,
        height: pos.y - currentAnnotation.y
      })
    }
  }

  const handleMouseUp = () => {
    if (!isDrawing || !currentAnnotation || !selectionStart || !selectionEnd) return

    setIsDrawing(false)

    // Calculate normalized crop area
    const x = Math.min(selectionStart.x, selectionEnd.x)
    const y = Math.min(selectionStart.y, selectionEnd.y)
    const w = Math.abs(selectionEnd.x - selectionStart.x)
    const h = Math.abs(selectionEnd.y - selectionStart.y)

    if (w > 5 && h > 5) {
      setCropArea({ x, y, width: w, height: h })
    }

    // Add annotation
    if (Math.abs(currentAnnotation.width) > 3 || Math.abs(currentAnnotation.height) > 3) {
      addAnnotation({
        ...currentAnnotation,
        x,
        y,
        width: w,
        height: h
      })
    }

    setSelectionStart(null)
    setSelectionEnd(null)
    setCurrentAnnotation(null)
  }

  // Keyboard handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.electronAPI.cancelScreenshot()
      } else if (e.key === 'z' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        undoAnnotation()
      } else if (e.key === 'Enter') {
        handleConfirm()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Confirm screenshot
  const handleConfirm = async () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const cropArea = useStore.getState().cropArea
    let outputDataUrl: string

    if (cropArea && cropArea.width > 10 && cropArea.height > 10) {
      // Crop to selection
      const cropCanvas = document.createElement('canvas')
      cropCanvas.width = cropArea.width
      cropCanvas.height = cropArea.height
      const cropCtx = cropCanvas.getContext('2d')
      if (!cropCtx) return

      cropCtx.drawImage(
        canvas,
        cropArea.x,
        cropArea.y,
        cropArea.width,
        cropArea.height,
        0,
        0,
        cropArea.width,
        cropArea.height
      )
      outputDataUrl = cropCanvas.toDataURL('image/png')
    } else {
      outputDataUrl = canvas.toDataURL('image/png')
    }

    await window.electronAPI.completeScreenshot(outputDataUrl)
    await window.electronAPI.closeOverlay()
  }

  return (
    <div ref={containerRef} className="canvas-container">
      <canvas
        ref={canvasRef}
        className="editor-canvas"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      {!screenshotDataUrl && (
        <div className="loading-overlay">
          <div className="loading-text">正在加载截图...</div>
        </div>
      )}
    </div>
  )
}

export default CanvasEditor