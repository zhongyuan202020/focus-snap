import type { ToolType } from '../types/annotations'
import type { Rect } from '../hooks/useSelection'

interface ToolbarProps {
  currentTool: ToolType | null
  color: string
  thickness: number
  selectionRect: Rect | null
  canUndo: boolean
  canRedo: boolean
  onToolChange: (tool: ToolType | null) => void
  onColorChange: (color: string) => void
  onThicknessChange: (thickness: number) => void
  onUndo: () => void
  onRedo: () => void
  onConfirm: () => void
  onCancel: () => void
  onSave: () => void
}

const TOOLS: { type: ToolType; icon: string; label: string; shortcut: string }[] = [
  { type: 'rectangle', icon: '▭', label: '矩形', shortcut: 'R' },
  { type: 'ellipse', icon: '○', label: '圆形', shortcut: 'O' },
  { type: 'arrow', icon: '→', label: '箭头', shortcut: 'A' },
  { type: 'freehand', icon: '✎', label: '涂鸦', shortcut: 'P' },
  { type: 'text', icon: 'T', label: '文字', shortcut: 'T' },
  { type: 'mosaic', icon: '▣', label: '马赛克', shortcut: 'M' },
  { type: 'blur', icon: '◎', label: '模糊', shortcut: 'B' }
]

export default function Toolbar({
  currentTool,
  color,
  thickness,
  selectionRect,
  canUndo,
  canRedo,
  onToolChange,
  onColorChange,
  onThicknessChange,
  onUndo,
  onRedo,
  onConfirm,
  onCancel,
  onSave
}: ToolbarProps) {
  if (!selectionRect) return null

  // 工具栏位置：选区下方居中
  const barWidth = Math.min(580, selectionRect.width + 40)
  const left = selectionRect.x + selectionRect.width / 2 - barWidth / 2
  const top = selectionRect.y + selectionRect.height + 8

  return (
    <div
      className="fixed z-50 flex flex-col gap-1"
      style={{ left, top, minWidth: barWidth }}
    >
      {/* 颜色 + 粗细设置行 */}
      <div className="flex items-center gap-3 px-3 py-1.5 bg-black/80 rounded-lg mx-auto">
        <label className="flex items-center gap-1.5 text-white text-xs">
          <span>颜色</span>
          <input
            type="color"
            value={color}
            onChange={(e) => onColorChange(e.target.value)}
            className="w-6 h-6 p-0 border-0 cursor-pointer rounded"
          />
        </label>
        <label className="flex items-center gap-1.5 text-white text-xs">
          <span>粗细</span>
          <input
            type="range"
            min="1"
            max="8"
            value={thickness}
            onChange={(e) => onThicknessChange(Number(e.target.value))}
            className="w-20 h-1 accent-blue-500 cursor-pointer"
          />
          <span className="w-3 text-center">{thickness}px</span>
        </label>
      </div>

      {/* 工具按钮行 */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 bg-black/80 rounded-lg shadow-lg mx-auto">
        {/* 绘图工具 */}
        {TOOLS.map((tool) => (
          <button
            key={tool.type}
            title={`${tool.label} (${tool.shortcut})`}
            className={`flex items-center justify-center w-8 h-8 rounded text-sm transition-colors
              ${currentTool === tool.type
                ? 'bg-blue-500 text-white'
                : 'text-white/80 hover:bg-white/10 hover:text-white'
              }`}
            onClick={() => onToolChange(currentTool === tool.type ? null : tool.type)}
          >
            {tool.icon}
          </button>
        ))}

        {/* 分隔符 */}
        <div className="w-px h-6 mx-1 bg-white/20" />

        {/* 撤销/重做 */}
        <button
          title={`撤销 (${navigator.platform.includes('Mac') ? '⌘Z' : 'Ctrl+Z'})`}
          className={`flex items-center justify-center w-8 h-8 rounded text-sm transition-colors
            ${canUndo ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-white/20 cursor-not-allowed'}`}
          onClick={onUndo}
          disabled={!canUndo}
        >
          ↩
        </button>
        <button
          title={`重做 (${navigator.platform.includes('Mac') ? '⌘⇧Z' : 'Ctrl+Shift+Z'})`}
          className={`flex items-center justify-center w-8 h-8 rounded text-sm transition-colors
            ${canRedo ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-white/20 cursor-not-allowed'}`}
          onClick={onRedo}
          disabled={!canRedo}
        >
          ↪
        </button>

        {/* 分隔符 */}
        <div className="w-px h-6 mx-1 bg-white/20" />

        {/* 操作按钮 */}
        <button
          title="保存到本地 (Ctrl+S)"
          className="flex items-center justify-center w-8 h-8 rounded text-sm text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          onClick={onSave}
        >
          ⬇
        </button>
        <button
          title="取消 (ESC)"
          className="flex items-center justify-center w-8 h-8 rounded text-sm text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
          onClick={onCancel}
        >
          ✕
        </button>
        <button
          title="确定 (Enter)"
          className="flex items-center justify-center w-8 h-8 rounded text-sm text-green-400 hover:bg-green-500/20 hover:text-green-300 transition-colors font-bold"
          onClick={onConfirm}
        >
          ✓
        </button>
      </div>
    </div>
  )
}
