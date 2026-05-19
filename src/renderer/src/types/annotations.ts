export interface Point {
  x: number
  y: number
}

export type ToolType =
  | 'rectangle'
  | 'ellipse'
  | 'arrow'
  | 'freehand'
  | 'text'
  | 'mosaic'
  | 'blur'

export interface Annotation {
  id: string
  type: ToolType
  color: string
  thickness: number
  /** 路径点 — 不同工具使用方式不同 */
  points: Point[]
  text?: string
}

/** 临时绘制中的标注（鼠标未松开） */
export interface PendingAnnotation {
  type: ToolType
  color: string
  thickness: number
  startPoint: Point
  currentPoint: Point
  /** 涂鸦的路径点 */
  path?: Point[]
  /** 文字输入 */
  text?: string
}

export { type Rect } from '../hooks/useSelection'
