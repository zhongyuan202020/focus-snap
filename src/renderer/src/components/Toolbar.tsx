import React from 'react'
import { useStore, ToolType } from '../store/useStore'

const TOOLS: { type: ToolType; label: string; icon: string }[] = [
  { type: 'rect', label: '矩形', icon: '▢' },
  { type: 'ellipse', label: '椭圆', icon: '○' },
  { type: 'arrow', label: '箭头', icon: '→' },
  { type: 'text', label: '文字', icon: 'T' },
  { type: 'mosaic', label: '马赛克', icon: '■' }
]

const COLORS = ['#ff4444', '#ff8800', '#ffdd00', '#44aa44', '#4488ff', '#aa44ff', '#ffffff', '#000000']

const Toolbar: React.FC = () => {
  const activeTool = useStore((s) => s.activeTool)
  const setActiveTool = useStore((s) => s.setActiveTool)
  const strokeColor = useStore((s) => s.strokeColor)
  const setStrokeColor = useStore((s) => s.setStrokeColor)
  const strokeWidth = useStore((s) => s.strokeWidth)
  const setStrokeWidth = useStore((s) => s.setStrokeWidth)
  const undoAnnotation = useStore((s) => s.undoAnnotation)
  const annotations = useStore((s) => s.annotations)

  const handleConfirm = async () => {
    const canvas = document.querySelector('canvas')
    if (!canvas) return

    const cropArea = useStore.getState().cropArea
    let outputDataUrl: string

    if (cropArea && cropArea.width > 10 && cropArea.height > 10) {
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

  const handleCancel = () => {
    window.electronAPI.cancelScreenshot()
  }

  return (
    <div className="toolbar">
      {/* Drawing Tools */}
      <div className="toolbar-group">
        {TOOLS.map((tool) => (
          <button
            key={tool.type}
            className={`toolbar-btn ${activeTool === tool.type ? 'active' : ''}`}
            onClick={() => setActiveTool(tool.type)}
            title={tool.label}
          >
            <span className="tool-icon">{tool.icon}</span>
            <span className="tool-label">{tool.label}</span>
          </button>
        ))}
      </div>

      {/* Divider */}
      <div className="toolbar-divider" />

      {/* Colors */}
      <div className="toolbar-group">
        <div className="toolbar-colors">
          {COLORS.map((color) => (
            <button
              key={color}
              className={`color-btn ${strokeColor === color ? 'active' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => setStrokeColor(color)}
              title={color}
            />
          ))}
        </div>
      </div>

      {/* Stroke Width */}
      <div className="toolbar-group">
        <label className="toolbar-label">粗细</label>
        <input
          type="range"
          min="1"
          max="10"
          value={strokeWidth}
          onChange={(e) => setStrokeWidth(Number(e.target.value))}
          className="stroke-slider"
        />
      </div>

      {/* Undo */}
      <div className="toolbar-group">
        <button
          className="toolbar-btn"
          onClick={undoAnnotation}
          disabled={annotations.length === 0}
          title="撤销 (Ctrl+Z)"
        >
          <span className="tool-icon">↩</span>
          <span className="tool-label">撤销</span>
        </button>
      </div>

      {/* Actions */}
      <div className="toolbar-group toolbar-actions">
        <button className="action-btn cancel-btn" onClick={handleCancel}>
          取消
        </button>
        <button className="action-btn confirm-btn" onClick={handleConfirm}>
          确认 (Enter)
        </button>
      </div>
    </div>
  )
}

export default Toolbar