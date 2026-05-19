import { useEffect, useRef } from 'react'

/**
 * 全屏遮罩窗口（Phase 2 实现选区交互和编辑功能）
 * 当前为占位组件，验证渲染流程
 */
export default function Overlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 设置 canvas 尺寸为屏幕大小
    canvas.width = window.screen.width
    canvas.height = window.screen.height

    // 加载截图并绘制
    window.electronAPI.captureScreen().then((dataUrl) => {
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, 0)
        // 绘制半透明暗色蒙层
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
      img.src = dataUrl
    })
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 cursor-crosshair"
      style={{ width: '100vw', height: '100vh' }}
    />
  )
}
