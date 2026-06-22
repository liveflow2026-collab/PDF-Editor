import type { BackgroundPatch, TextBlock } from '../types'

type RGB = [number, number, number]
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const distance = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hex = (color: RGB) => `#${color.map(channel => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0')).join('')}`

function averageRegion(data: Uint8ClampedArray, width: number, x0: number, y0: number, x1: number, y1: number): RGB {
  let red = 0, green = 0, blue = 0, count = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const offset = (y * width + x) * 4
    red += data[offset]; green += data[offset + 1]; blue += data[offset + 2]; count++
  }
  return count ? [red / count, green / count, blue / count] : [255, 255, 255]
}

export function sampleTextAppearance(canvas: HTMLCanvasElement, block: TextBlock): Pick<TextBlock, 'detectedColor' | 'sampledBackgroundPatch'> {
  const padding = clamp(Math.ceil(block.fontSize * .28), 4, 10)
  const x = clamp(Math.floor(block.x - padding), 0, canvas.width - 1)
  const y = clamp(Math.floor(block.y - padding), 0, canvas.height - 1)
  const width = clamp(Math.ceil(block.width + padding * 2), 1, canvas.width - x)
  const height = clamp(Math.ceil(block.height + padding * 2), 1, canvas.height - y)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const original = context.getImageData(x, y, width, height)
  const band = Math.max(1, Math.min(3, Math.floor(Math.min(width, height) / 3)))
  const topLeft = averageRegion(original.data, width, 0, 0, band, band)
  const topRight = averageRegion(original.data, width, width - band, 0, width, band)
  const bottomLeft = averageRegion(original.data, width, 0, height - band, band, height)
  const bottomRight = averageRegion(original.data, width, width - band, height - band, width, height)

  const backgroundAt = (px: number, py: number): RGB => {
    const u = width <= 1 ? 0 : px / (width - 1), v = height <= 1 ? 0 : py / (height - 1)
    return [0, 1, 2].map(channel => (topLeft[channel] * (1 - u) + topRight[channel] * u) * (1 - v) + (bottomLeft[channel] * (1 - u) + bottomRight[channel] * u) * v) as RGB
  }

  let borderResidual = 0, borderSamples = 0
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    if (px >= band && px < width - band && py >= band && py < height - band) continue
    const offset = (py * width + px) * 4
    borderResidual += distance([original.data[offset], original.data[offset + 1], original.data[offset + 2]], backgroundAt(px, py))
    borderSamples++
  }
  // Solid fills and smooth gradients are reconstructed across the complete
  // text box. Textured/photo backgrounds use a localized glyph mask instead.
  const smoothBackground = borderResidual / Math.max(1, borderSamples) < 14
  const cornerColors = [topLeft, topRight, bottomLeft, bottomRight]
  let cornerSpread = 0
  for (let first = 0; first < cornerColors.length; first++) {
    for (let second = first + 1; second < cornerColors.length; second++) {
      cornerSpread = Math.max(cornerSpread, distance(cornerColors[first], cornerColors[second]))
    }
  }
  // Fully opaque patches are safer on flat fills: transparent PNG edges can
  // be resampled by PDF viewers into a faint hairline around the edit.
  const uniformBackground = smoothBackground && cornerSpread < 10

  // Find the dominant foreground cluster after subtracting the locally
  // interpolated background. This is the fallback when PDF operators do not
  // expose a reliable fill color for a text item.
  const clusters = new Map<string, { count: number; color: RGB }>()
  for (let py = padding; py < height - padding; py++) for (let px = padding; px < width - padding; px++) {
    const offset = (py * width + px) * 4
    const color: RGB = [original.data[offset], original.data[offset + 1], original.data[offset + 2]]
    if (distance(color, backgroundAt(px, py)) < 26) continue
    const key = color.map(channel => Math.round(channel / 32) * 32).join(',')
    const cluster = clusters.get(key) || { count: 0, color: [0, 0, 0] as RGB }
    cluster.count++; cluster.color = color; clusters.set(key, cluster)
  }
  const dominant = [...clusters.values()].sort((a, b) => b.count - a.count)[0]?.color
  const operatorColor = /^#[0-9a-f]{6}$/i.test(block.detectedColor) ? block.detectedColor : undefined
  const sampledColor = dominant ? hex(dominant) : '#111827'
  const detectedColor = operatorColor || sampledColor
  const textColor: RGB = (detectedColor.match(/[0-9a-f]{2}/gi) || ['11', '18', '27']).map(value => parseInt(value, 16)) as RGB

  // Smooth areas receive a complete reconstructed background with feathered
  // outer padding. Complex areas use a dilated glyph mask so antialiased edges
  // and descenders cannot survive as gray shadows.
  const patchCanvas = document.createElement('canvas')
  patchCanvas.width = width; patchCanvas.height = height
  const patchContext = patchCanvas.getContext('2d')!
  const patch = patchContext.createImageData(width, height)
  const rawMask = new Float32Array(width * height)
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    const offset = (py * width + px) * 4
    const actual: RGB = [original.data[offset], original.data[offset + 1], original.data[offset + 2]]
    const background = backgroundAt(px, py)
    const backgroundDistance = distance(actual, background)
    const textDistance = distance(actual, textColor)
    const affinity = backgroundDistance / Math.max(1, backgroundDistance + textDistance)
    const edgeDistance = Math.min(px, py, width - 1 - px, height - 1 - py)
    rawMask[py * width + px] = uniformBackground
      ? 1
      : smoothBackground
        ? clamp(edgeDistance / 2, 0, 1)
        : clamp((backgroundDistance - 3) / 18, 0, 1) * clamp((affinity - .12) / .38, 0, 1)
    patch.data[offset] = background[0]; patch.data[offset + 1] = background[1]; patch.data[offset + 2] = background[2]
  }
  const dilationRadius = smoothBackground ? 0 : 2
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    let alpha = rawMask[py * width + px]
    for (let dy = -dilationRadius; dy <= dilationRadius; dy++) for (let dx = -dilationRadius; dx <= dilationRadius; dx++) {
      const sampleX = px + dx, sampleY = py + dy
      if (sampleX >= 0 && sampleX < width && sampleY >= 0 && sampleY < height) alpha = Math.max(alpha, rawMask[sampleY * width + sampleX])
    }
    patch.data[(py * width + px) * 4 + 3] = Math.round(clamp(alpha * 1.15, 0, 1) * 255)
  }
  patchContext.putImageData(patch, 0, 0)
  const sampledBackgroundPatch: BackgroundPatch = { dataUrl: patchCanvas.toDataURL('image/png'), x, y, width, height, padding }
  return { detectedColor, sampledBackgroundPatch }
}

export function enrichTextBlocksFromCanvas(canvas: HTMLCanvasElement, blocks: TextBlock[]) {
  return blocks.map(block => ({ ...block, ...sampleTextAppearance(canvas, block) }))
}
