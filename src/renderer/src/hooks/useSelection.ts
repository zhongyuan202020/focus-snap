export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export type SelectionStatus = 'idle' | 'selecting' | 'locked' | 'adjusting' | 'moving'

export type HandlePosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'inside'
  | 'outside'

const HANDLE_SIZE = 8
const EDGE_THRESHOLD = 6

/** 归一化矩形：确保 width/height 为正数 */
export function normalizeRect(r: { x: number; y: number; width: number; height: number }): Rect {
  let { x, y, width, height } = r
  if (width < 0) {
    x = x + width
    width = -width
  }
  if (height < 0) {
    y = y + height
    height = -height
  }
  return { x, y, width, height }
}

/** 检测鼠标在选区的哪个位置（边/角/内部/外部） */
export function hitTestSelection(
  px: number,
  py: number,
  rect: Rect
): HandlePosition {
  const { x, y, width, height } = rect
  const right = x + width
  const bottom = y + height

  // 角（优先级最高）
  if (Math.abs(px - x) <= HANDLE_SIZE && Math.abs(py - y) <= HANDLE_SIZE) return 'top-left'
  if (Math.abs(px - right) <= HANDLE_SIZE && Math.abs(py - y) <= HANDLE_SIZE) return 'top-right'
  if (Math.abs(px - x) <= HANDLE_SIZE && Math.abs(py - bottom) <= HANDLE_SIZE) return 'bottom-left'
  if (Math.abs(px - right) <= HANDLE_SIZE && Math.abs(py - bottom) <= HANDLE_SIZE) return 'bottom-right'

  // 边
  if (Math.abs(py - y) <= EDGE_THRESHOLD && px > x + HANDLE_SIZE && px < right - HANDLE_SIZE) return 'top'
  if (Math.abs(py - bottom) <= EDGE_THRESHOLD && px > x + HANDLE_SIZE && px < right - HANDLE_SIZE) return 'bottom'
  if (Math.abs(px - x) <= EDGE_THRESHOLD && py > y + HANDLE_SIZE && py < bottom - HANDLE_SIZE) return 'left'
  if (Math.abs(px - right) <= EDGE_THRESHOLD && py > y + HANDLE_SIZE && py < bottom - HANDLE_SIZE) return 'right'

  // 内部
  if (px >= x && px <= right && py >= y && py <= bottom) return 'inside'

  return 'outside'
}

/** 根据 handle 位置调整选区 */
export function adjustRect(
  rect: Rect,
  handle: HandlePosition,
  dx: number,
  dy: number
): Rect {
  let { x, y, width, height } = rect

  switch (handle) {
    case 'top-left':
      x += dx; y += dy; width -= dx; height -= dy; break
    case 'top-right':
      y += dy; width += dx; height -= dy; break
    case 'bottom-left':
      x += dx; width -= dx; height += dy; break
    case 'bottom-right':
      width += dx; height += dy; break
    case 'top':
      y += dy; height -= dy; break
    case 'bottom':
      height += dy; break
    case 'left':
      x += dx; width -= dx; break
    case 'right':
      width += dx; break
    default:
      break
  }

  // 最小尺寸限制
  const minSize = 10
  if (width < minSize) {
    if (handle === 'top-left' || handle === 'bottom-left' || handle === 'left') {
      x = x + width - minSize
    }
    width = minSize
  }
  if (height < minSize) {
    if (handle === 'top-left' || handle === 'top-right' || handle === 'top') {
      y = y + height - minSize
    }
    height = minSize
  }

  return normalizeRect({ x, y, width, height })
}
