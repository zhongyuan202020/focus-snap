import { create } from 'zustand'

export type ToolType = 'rect' | 'ellipse' | 'arrow' | 'text' | 'mosaic' | 'select'

export interface Annotation {
  id: string
  type: ToolType
  x: number
  y: number
  width: number
  height: number
  color: string
  lineWidth: number
  text?: string
  fontSize?: number
}

interface StoreState {
  // Screenshot
  screenshotDataUrl: string | null
  setScreenshotDataUrl: (dataUrl: string | null) => void

  // Selection
  selectionStart: { x: number; y: number } | null
  selectionEnd: { x: number; y: number } | null
  setSelectionStart: (point: { x: number; y: number } | null) => void
  setSelectionEnd: (point: { x: number; y: number } | null) => void

  // Crop area (relative to screenshot)
  cropArea: { x: number; y: number; width: number; height: number } | null
  setCropArea: (area: { x: number; y: number; width: number; height: number } | null) => void

  // Canvas viewer state
  viewportOffset: { x: number; y: number }
  setViewportOffset: (offset: { x: number; y: number }) => void
  viewportScale: number
  setViewportScale: (scale: number) => void

  // Tools
  activeTool: ToolType
  setActiveTool: (tool: ToolType) => void

  // Drawing
  annotations: Annotation[]
  addAnnotation: (annotation: Annotation) => void
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void
  removeAnnotation: (id: string) => void
  clearAnnotations: () => void
  undoAnnotation: () => void
  annotationHistory: Annotation[][]

  // Drawing state
  isDrawing: boolean
  setIsDrawing: (drawing: boolean) => void
  currentAnnotation: Annotation | null
  setCurrentAnnotation: (annotation: Annotation | null) => void

  // Colors
  strokeColor: string
  setStrokeColor: (color: string) => void
  strokeWidth: number
  setStrokeWidth: (width: number) => void
  fontSize: number
  setFontSize: (size: number) => void

  // Displays
  displays: DisplayInfo[]
  setDisplays: (displays: DisplayInfo[]) => void
}

let annotationCounter = 0
const generateId = (): string => {
  annotationCounter++
  return `annotation-${annotationCounter}-${Date.now()}`
}

export const useStore = create<StoreState>((set, get) => ({
  // Screenshot
  screenshotDataUrl: null,
  setScreenshotDataUrl: (dataUrl) => set({ screenshotDataUrl: dataUrl }),

  // Selection
  selectionStart: null,
  selectionEnd: null,
  setSelectionStart: (point) => set({ selectionStart: point }),
  setSelectionEnd: (point) => set({ selectionEnd: point }),

  // Crop area
  cropArea: null,
  setCropArea: (area) => set({ cropArea: area }),

  // Viewport
  viewportOffset: { x: 0, y: 0 },
  setViewportOffset: (offset) => set({ viewportOffset: offset }),
  viewportScale: 1,
  setViewportScale: (scale) => set({ viewportScale: scale }),

  // Tools
  activeTool: 'rect',
  setActiveTool: (tool) => set({ activeTool: tool }),

  // Drawing / Annotations
  annotations: [],
  addAnnotation: (annotation) =>
    set((state) => {
      const newAnnotation = { ...annotation, id: annotation.id || generateId() }
      const newHistory = [...state.annotationHistory, [...state.annotations]]
      return {
        annotations: [...state.annotations, newAnnotation],
        annotationHistory: newHistory
      }
    }),
  updateAnnotation: (id, updates) =>
    set((state) => ({
      annotations: state.annotations.map((a) => (a.id === id ? { ...a, ...updates } : a))
    })),
  removeAnnotation: (id) =>
    set((state) => ({
      annotations: state.annotations.filter((a) => a.id !== id)
    })),
  clearAnnotations: () => set({ annotations: [], annotationHistory: [] }),
  undoAnnotation: () =>
    set((state) => {
      if (state.annotationHistory.length === 0) return state
      const previous = state.annotationHistory[state.annotationHistory.length - 1]
      return {
        annotations: previous,
        annotationHistory: state.annotationHistory.slice(0, -1)
      }
    }),
  annotationHistory: [],

  // Drawing state
  isDrawing: false,
  setIsDrawing: (drawing) => set({ isDrawing: drawing }),
  currentAnnotation: null,
  setCurrentAnnotation: (annotation) => set({ currentAnnotation: annotation }),

  // Colors
  strokeColor: '#ff4444',
  setStrokeColor: (color) => set({ strokeColor: color }),
  strokeWidth: 2,
  setStrokeWidth: (width) => set({ strokeWidth: width }),
  fontSize: 16,
  setFontSize: (size) => set({ fontSize: size }),

  // Displays
  displays: [],
  setDisplays: (displays) => set({ displays: displays })
}))