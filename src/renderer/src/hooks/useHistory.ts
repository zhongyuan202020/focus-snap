import { useState, useCallback } from 'react'
import type { Annotation } from '../types/annotations'

interface HistoryState {
  past: Annotation[][]
  present: Annotation[]
  future: Annotation[][]
}

const MAX_HISTORY = 50

export function useHistory(initial: Annotation[] = []) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initial,
    future: []
  })

  const canUndo = state.past.length > 0
  const canRedo = state.future.length > 0

  /** 添加一个新状态快照 */
  const push = useCallback((annotations: Annotation[]) => {
    setState((prev) => ({
      past: [...prev.past.slice(-MAX_HISTORY + 1), prev.present],
      present: annotations,
      future: []
    }))
  }, [])

  /** 撤销 */
  const undo = useCallback((): Annotation[] => {
    let result = state.present
    setState((prev) => {
      if (prev.past.length === 0) return prev
      const previous = prev.past[prev.past.length - 1]!
      result = previous
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future]
      }
    })
    return result
  }, [state.present])

  /** 重做 */
  const redo = useCallback((): Annotation[] => {
    let result = state.present
    setState((prev) => {
      if (prev.future.length === 0) return prev
      const next = prev.future[0]!
      result = next
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1)
      }
    })
    return result
  }, [state.present])

  /** 重置 */
  const reset = useCallback(() => {
    setState({ past: [], present: [], future: [] })
  }, [])

  return {
    annotations: state.present,
    canUndo,
    canRedo,
    push,
    undo,
    redo,
    reset
  }
}
