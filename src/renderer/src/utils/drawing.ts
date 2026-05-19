import type { Annotation, PendingAnnotation, Point } from '../types/annotations'

/** 绘制已完成标注 */
export function drawAnnotation(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  ctx.save()
  ctx.strokeStyle = ann.color
  ctx.fillStyle = ann.color
  ctx.lineWidth = ann.thickness
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  switch (ann.type) {
    case 'rectangle':
      drawRectShape(ctx, ann)
      break
    case 'ellipse':
      drawEllipseShape(ctx, ann)
      break
    case 'arrow':
      drawArrowShape(ctx, ann)
      break
    case 'freehand':
      drawFreehandShape(ctx, ann)
      break
    case 'text':
      drawTextShape(ctx, ann)
      break
    case 'mosaic':
      drawMosaicShape(ctx, ann)
      break
    case 'blur':
      drawBlurShape(ctx, ann)
      break
  }

  ctx.restore()
}

/** 绘制进行中的标注（鼠标未松） */
export function drawPendingAnnotation(
  ctx: CanvasRenderingContext2D,
  pending: PendingAnnotation,
  sourceImageData?: ImageData
): void {
  ctx.save()
  ctx.strokeStyle = pending.color
  ctx.fillStyle = pending.color
  ctx.lineWidth = pending.thickness
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const { startPoint, currentPoint, type, path } = pending

  switch (type) {
    case 'rectangle':
      drawRect(ctx, startPoint.x, startPoint.y, currentPoint.x, currentPoint.y)
      break
    case 'ellipse':
      drawEllipse(ctx, startPoint.x, startPoint.y, currentPoint.x, currentPoint.y)
      break
    case 'arrow':
      drawArrow(ctx, startPoint.x, startPoint.y, currentPoint.x, currentPoint.y)
      break
    case 'freehand': {
      if (path && path.length > 1) {
        ctx.beginPath()
        ctx.moveTo(path[0]!.x, path[0]!.y)
        for (let i = 1; i < path.length; i++) {
          ctx.lineTo(path[i]!.x, path[i]!.y)
        }
        ctx.stroke()
      }
      break
    }
    case 'mosaic':
    case 'blur': {
      if (path && path.length > 1 && sourceImageData) {
        drawMosaicBlurPath(ctx, path, type, sourceImageData, pending.thickness)
      }
      break
    }
  }

  ctx.restore()
}

// ── 具体绘制函数 ──

function drawRect(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  const x = Math.min(x1, x2)
  const y = Math.min(y1, y2)
  const w = Math.abs(x2 - x1)
  const h = Math.abs(y2 - y1)
  ctx.strokeRect(x, y, w, h)
}

function drawRectShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (ann.points.length < 2) return
  drawRect(ctx, ann.points[0]!.x, ann.points[0]!.y, ann.points[1]!.x, ann.points[1]!.y)
}

function drawEllipse(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  const cx = (x1 + x2) / 2
  const cy = (y1 + y2) / 2
  const rx = Math.abs(x2 - x1) / 2
  const ry = Math.abs(y2 - y1) / 2
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.stroke()
}

function drawEllipseShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (ann.points.length < 2) return
  drawEllipse(ctx, ann.points[0]!.x, ann.points[0]!.y, ann.points[1]!.x, ann.points[1]!.y)
}

function drawArrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  const headLen = Math.max(10, ctx.lineWidth * 4)
  const angle = Math.atan2(y2 - y1, x2 - x1)

  // 画线
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  // 画箭头头部
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  )
  ctx.moveTo(x2, y2)
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  )
  ctx.stroke()
}

function drawArrowShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (ann.points.length < 2) return
  drawArrow(ctx, ann.points[0]!.x, ann.points[0]!.y, ann.points[1]!.x, ann.points[1]!.y)
}

function drawFreehandShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (ann.points.length < 2) return
  ctx.beginPath()
  ctx.moveTo(ann.points[0]!.x, ann.points[0]!.y)
  for (let i = 1; i < ann.points.length; i++) {
    ctx.lineTo(ann.points[i]!.x, ann.points[i]!.y)
  }
  ctx.stroke()
}

function drawTextShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  if (ann.points.length === 0 || !ann.text) return
  const { x, y } = ann.points[0]!
  ctx.font = `${ann.thickness * 7}px sans-serif`
  ctx.fillText(ann.text, x, y)
}

/** 从 ImageData 获取像素颜色 */
function getPixel(data: Uint8ClampedArray, x: number, y: number, w: number): string {
  const idx = (y * w + x) * 4
  if (idx < 0 || idx >= data.length) return 'rgba(0,0,0,0)'
  return `rgba(${data[idx]},${data[idx + 1]},${data[idx + 2]},${data[idx + 3]})`
}

function drawMosaicBlurPath(
  ctx: CanvasRenderingContext2D,
  path: Point[],
  type: 'mosaic' | 'blur',
  sourceData: ImageData,
  thickness: number
): void {
  const blockSize = type === 'mosaic' ? 8 : 12
  const imageData = ctx.createImageData(sourceData.width, sourceData.height)
  imageData.data.set(sourceData.data)

  const visited = new Set<string>()

  for (const pt of path) {
    for (let dx = -thickness; dx <= thickness; dx += blockSize) {
      for (let dy = -thickness; dy <= thickness; dy += blockSize) {
        const bx = Math.round(pt.x + dx)
        const by = Math.round(pt.y + dy)
        const key = `${bx},${by}`
        if (visited.has(key)) continue
        visited.add(key)

        const sx = Math.max(0, Math.min(bx, sourceData.width - blockSize))
        const sy = Math.max(0, Math.min(by, sourceData.height - blockSize))

        if (type === 'mosaic') {
          // 取左上角色作为整个块的颜色
          const color = getPixel(sourceData.data, sx, sy, sourceData.width)
          ctx.fillStyle = color
          ctx.fillRect(sx, sy, blockSize, blockSize)
        } else {
          // 模糊：取块内平均色
          let r = 0, g = 0, b = 0, count = 0
          for (let i = 0; i < blockSize; i++) {
            for (let j = 0; j < blockSize; j++) {
              const px = sx + i
              const py = sy + j
              if (px < sourceData.width && py < sourceData.height) {
                const idx = (py * sourceData.width + px) * 4
                r += sourceData.data[idx]!
                g += sourceData.data[idx + 1]!
                b += sourceData.data[idx + 2]!
                count++
              }
            }
          }
          if (count > 0) {
            ctx.fillStyle = `rgb(${r / count},${g / count},${b / count})`
            ctx.fillRect(sx, sy, blockSize, blockSize)
          }
        }
      }
    }
  }
}

function drawMosaicShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  // 需要 source data，通过外部传入
  // 这里使用保存在 canvas 上的 sourceImageData
  const sourceData = (ctx.canvas as any).__sourceImageData as ImageData | undefined
  if (!sourceData || ann.points.length < 2) return
  drawMosaicBlurPath(ctx, ann.points, 'mosaic', sourceData, ann.thickness)
}

function drawBlurShape(ctx: CanvasRenderingContext2D, ann: Annotation): void {
  const sourceData = (ctx.canvas as any).__sourceImageData as ImageData | undefined
  if (!sourceData || ann.points.length < 2) return
  drawMosaicBlurPath(ctx, ann.points, 'blur', sourceData, ann.thickness)
}

/**
 * 合成最终截图的裁剪结果（截图 + 标注合入）
 * 返回裁剪后的 PNG data URL
 */
export function compositeFinalImage(
  screenshotDataUrl: string,
  annotations: Annotation[],
  cropRect: { x: number; y: number; width: number; height: number },
  sourceImageData?: ImageData | null
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        // 离屏 Canvas：原始截图尺寸
        const fullCanvas = document.createElement('canvas')
        fullCanvas.width = img.width
        fullCanvas.height = img.height
        const ctx = fullCanvas.getContext('2d')
        if (!ctx) { reject(new Error('Canvas 创建失败')); return }

        // 1. 绘制截图
        ctx.drawImage(img, 0, 0, img.width, img.height)

        // 2. 保存 sourceData 供马赛克/模糊使用
        if (sourceImageData) {
          ;(ctx.canvas as any).__sourceImageData = sourceImageData
        }

        // 3. 绘制所有标注
        for (const ann of annotations) {
          drawAnnotation(ctx, ann)
        }

        // 4. 裁剪选区
        const croppedCanvas = document.createElement('canvas')
        croppedCanvas.width = cropRect.width
        croppedCanvas.height = cropRect.height
        const croppedCtx = croppedCanvas.getContext('2d')
        if (!croppedCtx) { reject(new Error('裁剪 Canvas 创建失败')); return }

        croppedCtx.drawImage(
          fullCanvas,
          cropRect.x, cropRect.y, cropRect.width, cropRect.height,
          0, 0, cropRect.width, cropRect.height
        )

        // 5. 导出为 PNG data URL
        resolve(croppedCanvas.toDataURL('image/png'))
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => reject(new Error('截图图片加载失败'))
    img.src = screenshotDataUrl
  })
}
