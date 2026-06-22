import { OPS, Util, type PDFPageProxy } from 'pdfjs-dist'
import type { TextBlock } from '../types'

type TextItemLike = { str: string; transform: number[]; width: number; height: number; fontName: string; }
type TextStyleLike = { fontFamily?: string; ascent?: number; descent?: number; vertical?: boolean; }

const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value > 1 ? value / 255 : value)) * 255)
const toHex = (red: number, green: number, blue: number) => `#${[red, green, blue].map(value => byte(value).toString(16).padStart(2, '0')).join('')}`
const values = (args: unknown): number[] => {
  if (Array.isArray(args)) return args.flatMap(values)
  if (ArrayBuffer.isView(args)) return Array.from(args as unknown as ArrayLike<number>)
  return typeof args === 'number' ? [args] : []
}

async function extractOperatorTextColors(page: PDFPageProxy) {
  try {
    const operators = await page.getOperatorList()
    const colors: string[] = []
    let fill = '#000000'
    operators.fnArray.forEach((operator, index) => {
      const rawArgs = operators.argsArray[index] as unknown[] | null
      const args = values(rawArgs)
      if (operator === OPS.setFillRGBColor && typeof rawArgs?.[0] === 'string') fill = rawArgs[0]
      else if (operator === OPS.setFillRGBColor && args.length >= 3) fill = toHex(args[0], args[1], args[2])
      if (operator === OPS.setFillGray && args.length) fill = toHex(args[0], args[0], args[0])
      if (operator === OPS.setFillCMYKColor && args.length >= 4) {
        const [c, m, y, k] = args.map(value => value > 1 ? value / 255 : value)
        fill = toHex(1 - Math.min(1, c + k), 1 - Math.min(1, m + k), 1 - Math.min(1, y + k))
      }
      if (operator === OPS.showText || operator === OPS.showSpacedText || operator === OPS.nextLineShowText || operator === OPS.nextLineSetSpacingShowText) colors.push(fill)
    })
    return colors
  } catch (error) {
    console.debug(`[EditPDF] Page ${page.pageNumber}: operator color extraction unavailable`, error)
    return []
  }
}

export async function extractTextBlocks(page: PDFPageProxy, scale: number): Promise<TextBlock[]> {
  const viewport = page.getViewport({ scale })
  const [content, operatorColors] = await Promise.all([page.getTextContent(), extractOperatorTextColors(page)])
  let textOrdinal = 0
  const blocks = content.items.flatMap((raw, index) => {
    if (!('str' in raw) || !raw.str.trim()) return []
    const item = raw as TextItemLike
    const tx = Util.transform(viewport.transform, item.transform)
    const fontSize = Math.max(1, Math.hypot(tx[2], tx[3]))
    const rotation = Math.atan2(tx[1], tx[0]) * 180 / Math.PI
    const width = Math.max(item.width * scale, fontSize * .3)
    const height = Math.max(item.height * scale || fontSize, fontSize)
    const style = (content.styles[item.fontName] || {}) as TextStyleLike
    const identity = `${item.fontName} ${style.fontFamily || ''}`.toLowerCase()
    const fontWeight = /bold|black|semibold|demi/.test(identity) ? 700 : 400
    const fontStyle = /italic|oblique/.test(identity) ? 'italic' as const : 'normal' as const
    const detectedColor = operatorColors[textOrdinal++] || '#000000'
    return [{
      id: `text-${page.pageNumber}-${index}`, text: item.str, pageIndex: page.pageNumber - 1,
      x: tx[4], y: tx[5] - height, width, height, fontSize, fontName: item.fontName,
      fontFamily: style.fontFamily || item.fontName, fontWeight, fontStyle,
      transform: [...tx], rotation, detectedColor,
    }]
  })
  console.info(`[EditPDF] Page ${page.pageNumber}: ${blocks.length} selectable text blocks detected`)
  return blocks
}

export function resolveRenderedFontMetadata(page: PDFPageProxy, blocks: TextBlock[]) {
  const commonObjects = (page as unknown as { commonObjs?: { get: (id: string) => { name?: string; fallbackName?: string; loadedName?: string } } }).commonObjs
  if (!commonObjects) return blocks
  return blocks.map(block => {
    try {
      const font = commonObjects.get(block.fontName)
      const resolvedName = font.name || font.fallbackName || font.loadedName || block.fontFamily
      const identity = resolvedName.toLowerCase()
      return { ...block, fontFamily: resolvedName, fontWeight: /bold|black|semibold|demi/.test(identity) ? 700 : block.fontWeight, fontStyle: /italic|oblique/.test(identity) ? 'italic' as const : block.fontStyle }
    } catch {
      return block
    }
  })
}
