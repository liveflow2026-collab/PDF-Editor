import { useEffect, useRef, useState } from 'react'
import type { PDFPageProxy } from 'pdfjs-dist'
import type { EditText, PdfEdit, TextBlock, Tool } from '../types'
import { extractTextBlocks, resolveRenderedFontMetadata } from '../utils/pdfTextExtractor'
import { enrichTextBlocksFromCanvas } from '../utils/canvasTextSampler'
import { getCanvasFontFamily } from '../utils/fontMapping'

const SCALE = 1.35

type Props = {
  page: PDFPageProxy
  tool: Tool
  edits: PdfEdit[]
  debugText: boolean
  pendingAsset: string | null
  onCommit: (edit: PdfEdit) => void
  onSize: (page: number, size: { width: number; height: number }) => void
  onAssetPlaced: () => void
}

export default function PageEditor({ page, tool, edits, debugText, pendingAsset, onCommit, onSize, onAssetPlaced }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const interactionRef = useRef<HTMLDivElement>(null)
  const renderPromiseRef = useRef<Promise<void> | null>(null)
  const committingRef = useRef(false)
  const [blocks, setBlocks] = useState<TextBlock[]>([])
  const [textLoading, setTextLoading] = useState(true)
  const [editing, setEditing] = useState<TextBlock | null>(null)
  const [value, setValue] = useState('')
  const [drawing, setDrawing] = useState<{ x: number; y: number }[]>([])
  const viewport = page.getViewport({ scale: SCALE })
  const pageEdits = edits.filter(edit => edit.page === page.pageNumber)

  useEffect(() => {
    let active = true
    const canvas = canvasRef.current!
    const context = canvas.getContext('2d')!
    canvas.width = viewport.width
    canvas.height = viewport.height

    if (!renderPromiseRef.current) {
      const renderTask = page.render({ canvas, canvasContext: context, viewport })
      renderPromiseRef.current = renderTask.promise.catch(error => {
        console.error(`[EditPDF] Page ${page.pageNumber} render failed`, error)
        throw error
      })
    }
    const rendered = renderPromiseRef.current

    // Extraction is intentionally independent from rendering. A cancelled canvas
    // render must never prevent getTextContent() from creating click targets.
    setTextLoading(true)
    extractTextBlocks(page, SCALE)
      .then(async found => {
        // RenderTask promises can be delayed by development Strict Mode. Wait
        // for the authoritative completion signal, with a paint fallback that
        // keeps text detection usable if PDF.js has already painted the canvas.
        await Promise.race([rendered, new Promise<void>(resolve => window.setTimeout(resolve, 1800))])
        if (active) setBlocks(enrichTextBlocksFromCanvas(canvas, resolveRenderedFontMetadata(page, found)))
      })
      .catch(error => { if (active) { setBlocks([]); console.error(`[EditPDF] Page ${page.pageNumber} text extraction failed`, error) } })
      .finally(() => { if (active) setTextLoading(false) })

    onSize(page.pageNumber, { width: viewport.width, height: viewport.height })
    return () => { active = false }
  }, [page])

  const replacementFor = (block: TextBlock) => pageEdits.find(
    (edit): edit is EditText => edit.kind === 'replace' && edit.sourceBlockId === block.id,
  )

  const selectBlock = (block: TextBlock) => {
    const replacement = replacementFor(block)
    committingRef.current = false
    if (debugText) console.table({ page: page.pageNumber, screenX: block.x, screenY: block.y, width: block.width, height: block.height, pdfX: block.x / SCALE, pdfY: page.getViewport({ scale: 1 }).height - ((block.y + block.height) / SCALE), color: block.detectedColor, blocksOnPage: blocks.length })
    setEditing(block)
    setValue(replacement?.text ?? block.text)
  }

  const commitExisting = () => {
    if (!editing || committingRef.current) return
    committingRef.current = true
    const previous = replacementFor(editing)
    const nextText = value.trimEnd()
    if (nextText !== (previous?.text ?? editing.text)) {
      onCommit({
        kind: 'replace', id: `replace-${editing.id}`, sourceBlockId: editing.id,
        page: page.pageNumber, text: nextText, originalText: editing.text,
        x: editing.x, y: editing.y, width: Math.max(editing.width, 4), height: editing.height,
        fontSize: editing.fontSize, rotation: editing.rotation, fontName: editing.fontName,
        fontFamily: editing.fontFamily, fontWeight: editing.fontWeight, fontStyle: editing.fontStyle,
        color: editing.detectedColor, backgroundPatch: editing.sampledBackgroundPatch,
      })
    }
    setEditing(null)
  }

  const localPoint = (event: React.PointerEvent | React.MouseEvent) => {
    const rect = interactionRef.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const placeTool = (event: React.MouseEvent) => {
    const { x, y } = localPoint(event)
    if (tool === 'text') onCommit({ kind: 'text', id: crypto.randomUUID(), page: page.pageNumber, text: 'Type here', x, y, width: 150, height: 24, fontSize: 16, color: '#111827' })
    if (tool === 'highlight') onCommit({ kind: 'highlight', id: crypto.randomUUID(), page: page.pageNumber, x, y, width: 140, height: 20, color: '#fde047', opacity: .45 })
    if ((tool === 'image' || tool === 'signature') && pendingAsset) {
      onCommit({ kind: tool, id: crypto.randomUUID(), page: page.pageNumber, dataUrl: pendingAsset, x, y, width: tool === 'signature' ? 170 : 180, height: tool === 'signature' ? 64 : 120 })
      onAssetPlaced()
    }
  }

  const startDraw = (event: React.PointerEvent) => {
    if (tool !== 'draw') return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrawing([localPoint(event)])
  }
  const moveDraw = (event: React.PointerEvent) => {
    if (tool === 'draw' && drawing.length) setDrawing(current => [...current, localPoint(event)])
  }
  const endDraw = () => {
    if (drawing.length > 1) onCommit({ kind: 'draw', id: crypto.randomUUID(), page: page.pageNumber, points: drawing, color: '#2563eb', thickness: 2.5 })
    setDrawing([])
  }

  return <section className="mb-8">
    <p className="mb-2 text-center text-xs font-semibold text-slate-400">Page {page.pageNumber}</p>
    <div className="relative mx-auto overflow-hidden bg-white shadow-xl shadow-slate-300/60" style={{ width: viewport.width, height: viewport.height }}>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-0" />

      <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
        {pageEdits.map(edit => {
          if (edit.kind === 'replace') return <div key={edit.id} className="contents">
            {edit.backgroundPatch && <img src={edit.backgroundPatch.dataUrl} className="absolute" style={{ left: edit.backgroundPatch.x, top: edit.backgroundPatch.y, width: edit.backgroundPatch.width, height: edit.backgroundPatch.height }} />}
            <div className="absolute overflow-visible whitespace-pre" style={{ left: edit.x, top: edit.y, minWidth: edit.width, minHeight: edit.height, color: edit.color, fontSize: edit.fontSize, lineHeight: `${edit.height}px`, fontFamily: getCanvasFontFamily(edit.fontFamily || edit.fontName), fontWeight: edit.fontWeight, fontStyle: edit.fontStyle, transform: `rotate(${edit.rotation || 0}deg)`, transformOrigin: 'left bottom' }}>{edit.text}</div>
          </div>
          if (edit.kind === 'text') return <div key={edit.id} className="absolute whitespace-pre text-slate-900" style={{ left: edit.x, top: edit.y, fontSize: edit.fontSize, lineHeight: `${edit.height}px` }}>{edit.text}</div>
          if (edit.kind === 'image' || edit.kind === 'signature') return <img key={edit.id} src={edit.dataUrl} className="absolute object-contain" style={{ left: edit.x, top: edit.y, width: edit.width, height: edit.height }} />
          if (edit.kind === 'highlight') return <div key={edit.id} className="absolute" style={{ left: edit.x, top: edit.y, width: edit.width, height: edit.height, background: edit.color, opacity: edit.opacity }} />
          if (edit.kind === 'draw') return <svg key={edit.id} className="absolute inset-0 h-full w-full"><polyline points={edit.points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke={edit.color} strokeWidth={edit.thickness} strokeLinecap="round" strokeLinejoin="round" /></svg>
          return null
        })}
        {drawing.length > 1 && <svg className="absolute inset-0 h-full w-full"><polyline points={drawing.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </div>

      <div className="pointer-events-none absolute inset-0 z-30" data-text-layer={`page-${page.pageNumber}`}>
        {blocks.map(block => {
          const replaced = Boolean(replacementFor(block))
          return <div key={block.id} className="contents"><button
            type="button" data-textblock={block.id} aria-label={`Edit text: ${block.text}`}
            onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); selectBlock(block) }}
            className={`absolute ${tool === 'select' ? 'pointer-events-auto' : 'pointer-events-none'} cursor-text bg-transparent p-0 text-transparent transition-colors ${debugText ? (replaced ? 'border border-blue-500' : 'border border-red-500') : 'border border-transparent hover:border-blue-500 hover:bg-blue-100/20'}`}
            style={{ left: block.x, top: block.y, width: Math.max(block.width, 8), height: Math.max(block.height, 8), transform: `rotate(${block.rotation}deg)`, transformOrigin: 'left bottom' }}
          />{debugText && <span className="absolute z-40 rounded bg-slate-950/80 px-1 py-0.5 font-mono text-[9px] leading-none text-white" style={{ left: block.x, top: Math.max(0, block.y - 13) }}>{block.detectedColor}</span>}</div>
        })}
      </div>

      <div ref={interactionRef} onClick={placeTool} onPointerDown={startDraw} onPointerMove={moveDraw} onPointerUp={endDraw}
        className={`absolute inset-0 z-20 ${tool === 'select' ? 'pointer-events-none' : 'pointer-events-auto'} ${tool === 'draw' ? 'cursor-crosshair' : 'cursor-copy'}`} />

      {!textLoading && blocks.length === 0 && <div className="pointer-events-none absolute inset-x-5 top-5 z-40 rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 text-center text-sm font-semibold text-amber-800 shadow-sm">No selectable text found. This may be a scanned PDF. Use OCR mode.</div>}

      {editing?.sampledBackgroundPatch && <img src={editing.sampledBackgroundPatch.dataUrl} className="pointer-events-none absolute z-40" style={{ left: editing.sampledBackgroundPatch.x, top: editing.sampledBackgroundPatch.y, width: editing.sampledBackgroundPatch.width, height: editing.sampledBackgroundPatch.height }} />}
      {editing && <textarea
        autoFocus value={value} onChange={event => setValue(event.target.value)} onBlur={commitExisting}
        onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); commitExisting() } if (event.key === 'Escape') setEditing(null) }}
        className="pointer-events-auto absolute z-50 resize-none overflow-hidden rounded-sm border-2 border-blue-500 bg-transparent px-0.5 shadow-lg outline-none"
        style={{ left: editing.x, top: editing.y, width: Math.max(editing.width + 20, 70), height: Math.max(editing.height + 8, 28), color: editing.detectedColor, fontSize: editing.fontSize, lineHeight: `${editing.height}px`, fontFamily: getCanvasFontFamily(editing.fontFamily), fontWeight: editing.fontWeight, fontStyle: editing.fontStyle, transform: `rotate(${editing.rotation}deg)`, transformOrigin: 'left bottom' }}
      />}
      {debugText && editing?.sampledBackgroundPatch && <div className="pointer-events-none absolute right-3 top-3 z-[60] w-44 rounded-xl border border-slate-700 bg-slate-950/90 p-2 text-[10px] text-white shadow-xl"><p className="font-semibold">Background repair patch</p><div className="checkerboard mt-1 overflow-hidden rounded"><img src={editing.sampledBackgroundPatch.dataUrl} className="h-12 w-full object-contain" /></div><p className="mt-1 font-mono">screen ({editing.x.toFixed(1)}, {editing.y.toFixed(1)}) · {editing.detectedColor}</p></div>}
    </div>
  </section>
}
