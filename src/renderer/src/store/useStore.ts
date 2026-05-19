import { create } from 'zustand'

export type ToolType = 'rect' | 'ellipse' | 'arrow' | 'text' | 'mosaic'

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

export type EditMode = 'idle' | 'selecting' | 'selected'
export type Phase = 'selection' | 'editing'

/** Window bounding box from system (for auto-detection) */
export interface WindowBounds {
  id: number
  title: string
  x: number
  y: number
  width: number
  height: number
}

interface StoreState {
  // Screenshot
  screenshotDataUrl: string | null
  setScreenshotDataUrl: (dataUrl: string | null) => void

  // Phase: selection (dark overlay) → editing (annotations)
  phase: Phase
  setPhase: (phase: Phase) => void

  // All displays bounds (to compute total area)
  displays: { x: number; y: number; width: number; height: number }[]
  setDisplays: (displays: { x: number; y: number; width: number; height: number }[]) => void

  // Window bounding boxes from the system
  windowBounds: WindowBounds[]
  setWindowBounds: (bounds: WindowBounds[]) => void

  // Currently hovered window index (for auto-highlight)
  hoveredWindowIndex: number | null
  setHoveredWindowIndex: (idx: number | null) => void

  // Edit mode: idle(等待选择) / selecting(正在拖拽) / selected(已选中)
  editMode: EditMode
  setEditMode: (mode: EditMode) => void

  // Manual drag selection (phase 'selection' manual drag)
  selectionStart: { x: number; y: number } | null
  selectionEnd: { x: number; y: number } | null
  setSelectionStart: (point: { x: number; y: number } | null) => void
  setSelectionEnd: (point: { x: number; y: number } | null) => void

  // Crop area (confirmed region, relative to full screenshot)
  cropArea: { x: number; y: number; width: number; height: number } | null
  setCropArea: (area: { x: number; y: number; width: number; height: number } | null) => void

  // Tools (only active in 'editing' phase)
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

  // Reset all overlay state
  resetOverlay: () => void
}

let annotationCounter = 0
const generateId = (): string => {
  annotationCounter++
  return `annotation-${annotationCounter}-${Date.now()}`
}

export const useStore = create<StoreState>((set) => ({
  // Screenshot
  screenshotDataUrl: null,
  setScreenshotDataUrl: (dataUrl) => set({ screenshotDataUrl: dataUrl }),

  // Phase
  phase: 'selection',
  setPhase: (phase) => set({ phase }),

  // Displays
  displays: [],
  setDisplays: (displays) => set({ displays }),

  // Window bounds
  windowBounds: [],
  setWindowBounds: (bounds) => set({ windowBounds: bounds }),

  // Hovered window
  hoveredWindowIndex: null,
  setHoveredWindowIndex: (idx) => set({ hoveredWindowIndex: idx }),

  // Edit mode
  editMode: 'idle',
  setEditMode: (mode) => set({ editMode: mode }),

  // Selection
  selectionStart: null,
  selectionEnd: null,
  setSelectionStart: (point) => set({ selectionStart: point }),
  setSelectionEnd: (point) => set({ selectionEnd: point }),

  // Crop area
  cropArea: null,
  setCropArea: (area) => set({ cropArea: area }),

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

  // Reset overlay state
  resetOverlay: () =>
    set({
      screenshotDataUrl: null,
      phase: 'selection',
      windowBounds: [],
      hoveredWindowIndex: null,
      editMode: 'idle',
      selectionStart: null,
      selectionEnd: null,
      cropArea: null,
      annotations: [],
      annotationHistory: [],
      isDrawing: false,
      currentAnnotation: null
    })
}))