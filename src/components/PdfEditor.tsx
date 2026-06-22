import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFPageProxy } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { LoaderCircle, PenLine, X } from 'lucide-react'
import EditorToolbar from './EditorToolbar'
import PageEditor from './PageEditor'
import type { PdfEdit, Tool } from '../types'
import { exportEditedPdf } from '../utils/pdfExporter'

GlobalWorkerOptions.workerSrc = workerSrc

export default function PdfEditor({file,onClose}:{file:File;onClose:()=>void}) {
  const [pages,setPages]=useState<PDFPageProxy[]>([])
  const [source,setSource]=useState<ArrayBuffer|null>(null)
  const [tool,setTool]=useState<Tool>('select')
  const [history,setHistory]=useState<PdfEdit[][]>([[]])
  const [cursor,setCursor]=useState(0)
  const [sizes,setSizes]=useState<{width:number;height:number}[]>([])
  const [pendingAsset,setPendingAsset]=useState<string|null>(null)
  const [signatureOpen,setSignatureOpen]=useState(false)
  const [signature,setSignature]=useState('')
  const [downloading,setDownloading]=useState(false)
  const [debugText,setDebugText]=useState(false)
  const imageInput=useRef<HTMLInputElement>(null)
  const edits=history[cursor]
  useEffect(()=>{let live=true;file.arrayBuffer().then(async bytes=>{if(!live)return;setSource(bytes);const pdf=await getDocument({data:bytes.slice(0)}).promise;const loaded=await Promise.all(Array.from({length:pdf.numPages},(_,i)=>pdf.getPage(i+1)));if(live)setPages(loaded)});return()=>{live=false}},[file])
  const commit=(edit:PdfEdit)=>{const existing=edits.findIndex(item=>item.id===edit.id);const next=existing<0?[...edits,edit]:edits.map((item,index)=>index===existing?edit:item);setHistory(h=>[...h.slice(0,cursor+1),next]);setCursor(c=>c+1)}
  const chooseTool=(next:Tool)=>{if(next==='image'){imageInput.current?.click();return}if(next==='signature'){setSignatureOpen(true);return}setTool(next);setPendingAsset(null)}
  const readImage=(picked?:File)=>{if(!picked)return;const reader=new FileReader();reader.onload=()=>{setPendingAsset(String(reader.result));setTool('image')};reader.readAsDataURL(picked)}
  const makeSignature=()=>{if(!signature.trim())return;const c=document.createElement('canvas');c.width=560;c.height=180;const ctx=c.getContext('2d')!;ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#111827';ctx.font='72px "Brush Script MT", "Segoe Script", cursive';ctx.textBaseline='middle';ctx.fillText(signature,18,95);setPendingAsset(c.toDataURL('image/png'));setTool('signature');setSignatureOpen(false)}
  const download=async()=>{if(!source)return;setDownloading(true);try{const bytes=await exportEditedPdf(source,edits,sizes);const blob=new Blob([bytes as BlobPart],{type:'application/pdf'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${file.name.replace(/\.pdf$/i,'')}-edited.pdf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}finally{setDownloading(false)}}
  return <div className="min-h-screen bg-slate-200">
    <EditorToolbar tool={tool} onTool={chooseTool} undo={()=>setCursor(c=>Math.max(0,c-1))} redo={()=>setCursor(c=>Math.min(history.length-1,c+1))} canUndo={cursor>0} canRedo={cursor<history.length-1} onDownload={download} onClose={onClose} downloading={downloading}/>
    <input ref={imageInput} type="file" accept="image/png,image/jpeg" hidden onChange={e=>readImage(e.target.files?.[0])}/>
    <div className="sticky top-16 z-40 flex h-10 items-center justify-center border-b border-slate-300 bg-white/90 px-4 text-xs text-slate-500 backdrop-blur">
      <span className="max-w-[55vw] truncate font-semibold text-slate-700">{file.name}</span><span className="mx-2 text-slate-300">•</span>{pages.length||'…'} pages
      <label className="ml-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-600"><input type="checkbox" checked={debugText} onChange={e=>setDebugText(e.target.checked)} className="accent-blue-600"/> Debug text</label>
      {pendingAsset&&<span className="ml-3 rounded-full bg-blue-50 px-2 py-1 font-semibold text-blue-600">Click a page to place {tool}</span>}
    </div>
    <main className="mx-auto overflow-x-auto px-3 py-7 sm:px-8">
      {!pages.length ? <div className="flex h-[70vh] flex-col items-center justify-center text-slate-500"><LoaderCircle className="animate-spin text-blue-600" size={34}/><p className="mt-4 font-semibold">Opening your PDF…</p></div> : pages.map(page=><PageEditor key={page.pageNumber} page={page} tool={tool} edits={edits} debugText={debugText} pendingAsset={pendingAsset} onCommit={commit} onAssetPlaced={()=>{setPendingAsset(null);setTool('select')}} onSize={(n,s)=>setSizes(v=>{const copy=[...v];copy[n-1]=s;return copy})}/>) }
    </main>
    {signatureOpen&&<div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)setSignatureOpen(false)}}><div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"><div className="flex items-center justify-between"><div><p className="font-extrabold text-slate-900">Create a signature</p><p className="mt-1 text-sm text-slate-500">Type your name, then place it on the PDF.</p></div><button onClick={()=>setSignatureOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20}/></button></div><div className="checkerboard mt-5 rounded-2xl border border-slate-200 p-5"><input autoFocus value={signature} onChange={e=>setSignature(e.target.value)} onKeyDown={e=>e.key==='Enter'&&makeSignature()} placeholder="Your name" className="w-full border-0 bg-transparent text-center text-4xl text-slate-900 outline-none" style={{fontFamily:'"Brush Script MT", "Segoe Script", cursive'}}/></div><button onClick={makeSignature} disabled={!signature.trim()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-40"><PenLine size={17}/>Use signature</button></div></div>}
  </div>
}
