import React, { useRef, useEffect, useCallback, useState } from 'react'
import { useStore, Annotation, ToolType } from '../store/useStore'

const CanvasEditor: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  // Store
  const screenshotDataUrl = useStore((s) => s.screenshotDataUrl)
  const cropArea = useStore((s) => s.cropArea)
  const annotations = useStore((s) => s.annotations)
  const activeTool = useStore((s) => s.activeTool)
  const strokeColor = useStore((s) => s.strokeColor)
  const strokeWidth = useStore((s) => s.strokeWidth)
  const fontSize = useStore((s) => s.fontSize)
  const isDrawing = useStore((s) => s.isDrawing)
  const setIsDrawing = useStore((s) => s.setIsDrawing)
  const currentAnnotation = useStore((s) => s.currentAnnotation)
  const setCurrentAnnotation = useStore((s) => s.setCurrentAnnotation)
  const addAnnotation = useStore((s) => s.addAnnotation)
  const editMode = useStore((s) => s.editMode)
  const setEditMode = useStore((s) => s.setEditMode)
  const setPhase = useStore((s) => s.setPhase)
  const resetOverlay = useStore((s) => s.resetOverlay)
  const undoAnnotation = useStore((s) => s.undoAnnotation)

  // Canvas dimensions
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })

  // Initialize image from crop
  useEffect(() => {
    if (!screenshotDataUrl || !cropArea) return

    const img = new Image()
    img.onload = () => {
      imageRef.current = img
      // Create a temporary canvas to crop the screenshot
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = cropArea.width
      tempCanvas.height = cropArea.height
      const ctx = tempCanvas.getContext('2d')
      if (!ctx) return

      ctx.drawImage(
        img,
        cropArea.x,
        cropArea.y,
        cropArea.width,
        cropArea.height,
        0,
        0,
        cropArea.width,
        cropArea.height
      )

      // Set canvas size to cropped region
      setCanvasSize({ width: cropArea.width, height: cropArea.height })
      setEditMode('selected')

      // Draw the cropped image on the main canvas
      const canvas = canvasRef.current
      if (!canvas) return
      canvas.width = cropArea.width
      canvas.height = cropArea.height
      const canvasCtx = canvas.getContext('2d')
      if (!canvasCtx) return
      canvasCtx.drawImage(tempCanvas, 0, 0)
    }
    img.src = screenshotDataUrl
  }, [screenshotDataUrl, cropArea, setEditMode])

  // --- Drawing functions ---
  const drawAnnotation = useCallback(
    (ctx: CanvasRenderingContext2D, ann: Annotation) => {
      ctx.save()
      ctx.strokeStyle = ann.color
      ctx.lineWidth = ann.lineWidth
      ctx.fillStyle = ann.color

      switch (ann.type) {
        case 'rect':
          ctx.strokeRect(ann.x, ann.y, ann.width, ann.height)
          break

        case 'ellipse': {
          const cx = ann.x + ann.width / 2
          const cy = ann.y + ann.height / 2
          const rx = Math.abs(ann.width) / 2
          const ry = Math.abs(ann.height) / 2
          ctx.beginPath()
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
          ctx.stroke()
          break
        }

        case 'arrow': {
          const endX = ann.x + ann.width
          const endY = ann.y + ann.height
          const angle = Math.atan2(endY - ann.y, endX - ann.x)
          const arrowLen = Math.min(15, Math.sqrt(ann.width ** 2 + ann.height ** 2) * 0.3)

          ctx.beginPath()
          ctx.moveTo(ann.x, ann.y)
          ctx.lineTo(endX, endY)
          ctx.stroke()

          // Arrow head
          ctx.beginPath()
          ctx.moveTo(endX, endY)
          ctx.lineTo(
            endX - arrowLen * Math.cos(angle - Math.PI / 6),
            endY - arrowLen * Math.sin(angle - Math.PI / 6)
          )
          ctx.lineTo(
            endX - arrowLen * Math.cos(angle + Math.PI / 6),
            endY - arrowLen * Math.sin(angle + Math.PI / 6)
          )
          ctx.closePath()
          ctx.fill()
          break
        }

        case 'text': {
          const size = ann.fontSize || 16
          ctx.font = `${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
          ctx.fillText(ann.text || '', ann.x, ann.y)
          break
        }

        case 'mosaic': {
          const blockSize = Math.max(4, ann.lineWidth * 2)
          ctx.imageSmoothingEnabled = false
          ctx.fillStyle = ann.color
          for (let y = ann.y; y < ann.y + ann.height; y += blockSize) {
            for (let x = ann.x; x < ann.x + ann.width; x += blockSize) {
              // Pick a color from the underlying image at this block
              const imageData = ctx.getImageData(x, y, 1, 1)
              ctx.fillStyle = `rgb(${imageData.data[0]},${imageData.data[1]},${imageData.data[2]})`
              ctx.fillRect(x, y, blockSize, blockSize)
            }
          }
          break
        }
      }

      ctx.restore()
    },
    []
  )

  // --- Main draw function ---
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Redraw the cropped background from image
    const img = imageRef.current
    if (img && cropArea) {
      const tempCanvas = document.createElement('canvas')
      tempCanvas.width = cropArea.width
      tempCanvas.height = cropArea.height
      const tempCtx = tempCanvas.getContext('2d')
      if (!tempCtx) return
      tempCtx.drawImage(
        img,
        cropArea.x,
        cropArea.y,
        cropArea.width,
        cropArea.height,
        0,
        0,
        cropArea.width,
        cropArea.height
      )
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(tempCanvas, 0, 0)
    }

    // Re-draw all saved annotations
    for (const ann of annotations) {
      drawAnnotation(ctx, ann)
    }

    // Draw current annotation if actively drawing
    if (isDrawing && currentAnnotation) {
      drawAnnotation(ctx, currentAnnotation)
    }
  }, [annotations, drawAnnotation, isDrawing, currentAnnotation, cropArea])

  // Re-draw whenever annotations or drawing state changes
  useEffect(() => {
    drawCanvas()
  }, [drawCanvas])

  // --- Mouse handlers for drawing ---
  const getCanvasPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (editMode !== 'selected') return
    const pos = getCanvasPos(e)

    setIsDrawing(true)
    setCurrentAnnotation({
      id: '',
      type: activeTool,
      x: pos.x,
      y: pos.y,
      width: 0,
      height: 0,
      color: strokeColor,
      lineWidth: strokeWidth,
      fontSize: fontSize,
      text: ''
    })
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !currentAnnotation) return
    const pos = getCanvasPos(e)

    setCurrentAnnotation({
      ...currentAnnotation,
      width: pos.x - currentAnnotation.x,
      height: pos.y - currentAnnotation.y
    })
  }

  const handleMouseUp = () => {
    if (!isDrawing || !currentAnnotation) {
      setIsDrawing(false)
      return
    }

    const w = Math.abs(currentAnnotation.width)
    const h = Math.abs(currentAnnotation.height)
    const x = currentAnnotation.width < 0 ? currentAnnotation.x + currentAnnotation.width : currentAnnotation.x
    const y = currentAnnotation.height < 0 ? currentAnnotation.y + currentAnnotation.height : currentAnnotation.y

    if (w > 3 || h > 3) {
      if (currentAnnotation.type === 'text') {
        // For text tool, prompt for text
        const text = prompt('输入文字：', currentAnnotation.text || '')
        if (text) {
          addAnnotation({
            ...currentAnnotation,
            x,
            y,
            width: w,
            height: h,
            text
          })
        }
      } else {
        addAnnotation({
          ...currentAnnotation,
          x,
          y,
          width: w,
          height: h
        })
      }
    }

    setIsDrawing(false)
    setCurrentAnnotation(null)
  }

  // --- Confirm and complete screenshot (from crop area) ---
  const handleConfirm = async () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const outputDataUrl = canvas.toDataURL('image/png')
    await window.electronAPI.completeScreenshot(outputDataUrl)
    await window.electronAPI.closeOverlay()
    resetOverlay()
  }

  // --- Keyboard handler ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Go back to selection phase
        resetOverlay()
        // Re-trigger screenshot capture to restart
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
  }, [annotations, undoAnnotation])

  return (
    <div className="editor-container">
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="editor-canvas"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          cursor: 'crosshair',
          maxWidth: '100%',
          maxHeight: 'calc(100vh - 80px)',
          objectFit: 'contain'
        }}
      />
    </div>
  )
}

export default CanvasEditor