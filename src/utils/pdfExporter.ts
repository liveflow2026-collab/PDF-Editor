import { PDFDocument, degrees, rgb } from 'pdf-lib'
import type { PdfEdit } from '../types'
import { getStandardFont } from './fontMapping'

const hex = (value = '#111827') => {
  const v = value.replace('#','')
  return rgb(parseInt(v.slice(0,2),16)/255, parseInt(v.slice(2,4),16)/255, parseInt(v.slice(4,6),16)/255)
}

export async function exportEditedPdf(source: ArrayBuffer, edits: PdfEdit[], pageSizes: {width:number;height:number}[]) {
  const doc = await PDFDocument.load(source.slice(0))
  const fonts = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>()
  const fontFor = async (name = '', weight = 400, style = 'normal') => {
    const key = getStandardFont(name, weight, style)
    if (!fonts.has(key)) fonts.set(key, await doc.embedFont(key))
    return fonts.get(key)!
  }
  for (const edit of edits) {
    const page = doc.getPage(edit.page - 1)
    const rendered = pageSizes[edit.page - 1]
    if (!page || !rendered) continue
    const { width: pw, height: ph } = page.getSize()
    const sx = pw/rendered.width, sy = ph/rendered.height
    if (edit.kind === 'replace' || edit.kind === 'text') {
      // PDF.js is top-left based; PDF-lib is bottom-left based.
      const x = edit.x*sx, h = edit.height*sy, y = ph - ((edit.y + edit.height) * sy)
      if (edit.kind === 'replace' && edit.backgroundPatch) {
        const patchBytes = await fetch(edit.backgroundPatch.dataUrl).then(response => response.arrayBuffer())
        const patch = await doc.embedPng(patchBytes)
        page.drawImage(patch, {
          x: edit.backgroundPatch.x * sx,
          y: ph - ((edit.backgroundPatch.y + edit.backgroundPatch.height) * sy),
          width: edit.backgroundPatch.width * sx,
          height: edit.backgroundPatch.height * sy,
        })
      }
      const font = await fontFor(edit.fontFamily || edit.fontName, edit.fontWeight, edit.fontStyle)
      const size = Math.max(5, edit.fontSize*sy)
      page.drawText(edit.text, { x, y: y + Math.max(0,(h-size)*.45), size, font, color: hex(edit.color), rotate: degrees(edit.rotation || 0) })
    } else if (edit.kind === 'image' || edit.kind === 'signature') {
      const bytes = await fetch(edit.dataUrl).then(r => r.arrayBuffer())
      const image = edit.dataUrl.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
      page.drawImage(image, { x: edit.x*sx, y: ph-(edit.y+edit.height)*sy, width: edit.width*sx, height: edit.height*sy })
    } else if (edit.kind === 'highlight') {
      page.drawRectangle({ x: edit.x*sx, y: ph-(edit.y+edit.height)*sy, width: edit.width*sx, height: edit.height*sy, color: hex(edit.color), opacity: edit.opacity })
    } else if (edit.kind === 'draw') {
      for (let i=1;i<edit.points.length;i++) page.drawLine({ start:{x:edit.points[i-1].x*sx,y:ph-edit.points[i-1].y*sy}, end:{x:edit.points[i].x*sx,y:ph-edit.points[i].y*sy}, thickness:edit.thickness*((sx+sy)/2), color:hex(edit.color), lineCap:1 })
    }
  }
  return doc.save()
}
