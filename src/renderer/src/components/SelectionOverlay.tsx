import React, { useRef, useEffect, useCallback } from 'react'
import { useStore, WindowBounds } from '../store/useStore'

const MIN_SELECTION = 10

const SelectionOverlay: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null)

  // Store
  const screenshotDataUrl = useStore((s) => s.screenshotDataUrl)
  const windowBounds = useStore((s) => s.windowBounds)
  const hoveredWindowIndex = useStore((s) => s.hoveredWindowIndex)
  const setHoveredWindowIndex = useStore((s) => s.setHoveredWindowIndex)
  const selectionStart = useStore((s) => s.selectionStart)
  const selectionEnd = useStore((s) => s.selectionEnd)
  const setSelectionStart = useStore((s) => s.setSelectionStart)
  const setSelectionEnd = useStore((s) => s.setSelectionEnd)
  const editMode = useStore((s) => s.editMode)
  const setEditMode = useStore((s) => s.setEditMode)
  const setCropArea = useStore((s) => s.setCropArea)
  const setPhase = useStore((s) => s.setPhase)
  const resetOverlay = useStore((s) => s.resetOverlay)

  // Computed selection rectangle
  const hasSelection = editMode === 'selecting' && selectionStart && selectionEnd
  const sel = hasSelection
    ? {
        x: Math.min(selectionStart!.x, selectionEnd!.x),
        y: Math.min(selectionStart!.y, selectionEnd!.y),
        width: Math.abs(selectionEnd!.x - selectionStart!.x),
        height: Math.abs(selectionEnd!.y - selectionStart!.y)
      }
    : null

  // Highlighted window (free selection mode, cursor hovers over a window)
  const highlightedWindow =
    !sel && hoveredWindowIndex !== null && windowBounds[hoveredWindowIndex]
      ? windowBounds[hoveredWindowIndex]
      : null

  // --- Mouse handlers ---
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      setSelectionStart({ x: e.clientX, y: e.clientY })
      setSelectionEnd({ x: e.clientX, y: e.clientY })
      setEditMode('selecting')
    },
    [setSelectionStart, setSelectionEnd, setEditMode]
  )

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const cx = e.clientX
      const cy = e.clientY

      if (editMode === 'selecting') {
        setSelectionEnd({ x: cx, y: cy })
      } else {
        // Detect which window the cursor is over
        let foundIdx: number | null = null
        for (let i = 0; i < windowBounds.length; i++) {
          const w = windowBounds[i]
          if (cx >= w.x && cx <= w.x + w.width && cy >= w.y && cy <= w.y + w.height) {
            foundIdx = i
            break
          }
        }
        setHoveredWindowIndex(foundIdx)
      }
    },
    [editMode, windowBounds, setSelectionEnd, setHoveredWindowIndex]
  )

  const handleMouseUp = useCallback(() => {
    if (editMode !== 'selecting' || !selectionStart || !selectionEnd) return

    const x = Math.min(selectionStart.x, selectionEnd.x)
    const y = Math.min(selectionStart.y, selectionEnd.y)
    const w = Math.abs(selectionEnd.x - selectionStart.x)
    const h = Math.abs(selectionEnd.y - selectionStart.y)

    if (w > MIN_SELECTION && h > MIN_SELECTION) {
      setCropArea({ x, y, width: w, height: h })
      setPhase('editing')
    } else {
      setSelectionStart(null)
      setSelectionEnd(null)
      setEditMode('idle')
    }
  }, [editMode, selectionStart, selectionEnd, setCropArea, setPhase, setSelectionStart, setSelectionEnd, setEditMode])

  // Double-click a highlighted window to select it immediately
  const handleDoubleClick = useCallback(() => {
    if (hoveredWindowIndex !== null && windowBounds[hoveredWindowIndex]) {
      const w = windowBounds[hoveredWindowIndex]
      setCropArea({ x: w.x, y: w.y, width: w.width, height: w.height })
      setPhase('editing')
    }
  }, [hoveredWindowIndex, windowBounds, setCropArea, setPhase])

  // Keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editMode === 'selecting') {
          setSelectionStart(null)
          setSelectionEnd(null)
          setEditMode('idle')
        } else {
          window.electronAPI.cancelScreenshot()
          resetOverlay()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editMode, setSelectionStart, setSelectionEnd, setEditMode, resetOverlay])

  // --- Render helpers ---

  // The hint text shown at bottom
  const hintText = highlightedWindow
    ? `双击截图「${highlightedWindow.title}」· 拖拽自由选择区域 · ESC 退出`
    : editMode === 'idle'
    ? '拖拽选择截图区域 · ESC 退出'
    : '松开鼠标确认选区 · ESC 取消选择'

  // For the dark mask: if there's a selection, show 4 dark bars around it
  // We use a single overlay div clipped to show only the 4 bars via clip-path
  const renderDarkMask = () => {
    if (!sel) {
      // No selection: darken entire screen
      return <div className="dark-mask full" />
    }

    // Selection exists: mask everything EXCEPT the selection rectangle
    // We use CSS clip-path: exclude the selection rect from the dark overlay
    // clip-path: inset(top right bottom left) with a hole
    // The trick: use a polygon that goes around the outside then cuts in and around the selection
    const { x, y, width, height } = sel
    // We need to use large values (screen bounds) for the outer rect
    // Since we don't know exact screen size, use a very large number
    const L = 0
    const R = 99999
    const style: React.CSSProperties = {
      position: 'absolute',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.45)',
      // Draw outer rect clockwise, inner rect counter-clockwise = hole
      clipPath: `polygon(
        ${L}px ${L}px,
        ${R}px ${L}px,
        ${R}px ${R}px,
        ${L}px ${R}px,
        ${L}px ${L}px,
        ${x}px ${y}px,
        ${x}px ${y + height}px,
        ${x + width}px ${y + height}px,
        ${x + width}px ${y}px,
        ${x}px ${y}px
      )`
    }
    return <div className="dark-mask" style={style} />
  }

  // Selection border + label + handles
  const renderSelectionUI = () => {
    if (!sel) return null

    const { x, y, width, height } = sel
    const handles = [
      // corners
      { cx: x, cy: y, cursor: 'nwse-resize' },
      { cx: x + width / 2, cy: y, cursor: 'ns-resize' },
      { cx: x + width, cy: y, cursor: 'nesw-resize' },
      { cx: x, cy: y + height / 2, cursor: 'ew-resize' },
      { cx: x + width, cy: y + height / 2, cursor: 'ew-resize' },
      { cx: x, cy: y + height, cursor: 'nesw-resize' },
      { cx: x + width / 2, cy: y + height, cursor: 'ns-resize' },
      { cx: x + width, cy: y + height, cursor: 'nwse-resize' }
    ]

    return (
      <>
        {/* Selection border */}
        <div
          className="selection-border"
          style={{
            position: 'absolute',
            left: x - 1,
            top: y - 1,
            width: width + 2,
            height: height + 2,
            border: '2px solid #4a9eff',
            borderRadius: 2,
            pointerEvents: 'none',
            boxSizing: 'border-box'
          }}
        />
        {/* Size label */}
        <div
          className="selection-size-label"
          style={{
            position: 'absolute',
            left: x,
            top: y - 24,
            background: '#4a9eff',
            color: '#fff',
            fontSize: 12,
            padding: '2px 6px',
            borderRadius: 3,
            pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          {width} × {height}
        </div>
        {/* Drag handles */}
        {handles.map((h, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: h.cx - 4,
              top: h.cy - 4,
              width: 8,
              height: 8,
              background: '#fff',
              border: '2px solid #4a9eff',
              borderRadius: '50%',
              cursor: h.cursor,
              pointerEvents: 'none',
              boxSizing: 'border-box'
            }}
          />
        ))}
      </>
    )
  }

  // Window highlight border + label (when hovering a window)
  const renderWindowHighlight = () => {
    if (!highlightedWindow) return null
    const w = highlightedWindow
    return (
      <>
        <div
          className="window-highlight-border"
          style={{
            position: 'absolute',
            left: w.x - 2,
            top: w.y - 2,
            width: w.width + 4,
            height: w.height + 4,
            border: '2px solid #4a9eff',
            borderRadius: 3,
            pointerEvents: 'none',
            boxSizing: 'border-box'
          }}
        />
        <div
          className="window-highlight-label"
          style={{
            position: 'absolute',
            left: w.x,
            top: w.y - 24,
            background: '#4a9eff',
            color: '#fff',
            fontSize: 12,
            padding: '2px 8px',
            borderRadius: 3,
            pointerEvents: 'none',
            maxWidth: 300,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {w.title}
        </div>
      </>
    )
  }

  return (
    <div
      ref={containerRef}
      className="selection-overlay"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      style={{
        position: 'fixed',
        inset: 0,
        cursor: editMode === 'selecting' ? 'crosshair' : 'default',
        overflow: 'hidden',
        userSelect: 'none'
      }}
    >
      {/* Screenshot as full background */}
      {screenshotDataUrl && (
        <img
          src={screenshotDataUrl}
          alt="screenshot"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            pointerEvents: 'none'
          }}
          draggable={false}
        />
      )}

      {/* Dark mask (with optional hole for selection) */}
      {renderDarkMask()}

      {/* Window highlight (border + label) */}
      {renderWindowHighlight()}

      {/* Selection UI (border + size label + handles) */}
      {renderSelectionUI()}

      {/* Bottom hint bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 30,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(0, 0, 0, 0.7)',
          color: '#fff',
          fontSize: 13,
          padding: '6px 16px',
          borderRadius: 6,
          pointerEvents: 'none',
          whiteSpace: 'nowrap'
        }}
      >
        {hintText}
      </div>
    </div>
  )
}

export default SelectionOverlay