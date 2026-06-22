import { ChevronLeft, Download, Eraser, Highlighter, Image, MousePointer2, PenLine, Redo2, Signature, Type, Undo2 } from 'lucide-react'
import type { Tool } from '../types'

const tools: {id:Tool; label:string; icon: typeof Type}[] = [
  {id:'select',label:'Edit text',icon:MousePointer2},{id:'text',label:'Add text',icon:Type},{id:'image',label:'Image',icon:Image},{id:'signature',label:'Signature',icon:Signature},{id:'highlight',label:'Highlight',icon:Highlighter},{id:'draw',label:'Draw',icon:PenLine}
]
export default function EditorToolbar({tool,onTool,undo,redo,canUndo,canRedo,onDownload,onClose,downloading}:{tool:Tool;onTool:(t:Tool)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;onDownload:()=>void;onClose:()=>void;downloading:boolean}) {
  return <header className="sticky top-0 z-50 flex h-16 items-center gap-2 border-b border-slate-200 bg-white px-3 shadow-sm sm:px-5">
    <button onClick={onClose} className="mr-1 grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-slate-100" title="Back"><ChevronLeft/></button>
    <div className="hidden items-center gap-2 font-extrabold sm:flex"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white"><Eraser size={19}/></span>EditPDF</div>
    <div className="mx-auto flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
      {tools.map(({id,label,icon:Icon}) => <button key={id} onClick={() => onTool(id)} title={label} className={`flex min-w-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${tool===id?'bg-white text-blue-600 shadow-sm':'text-slate-600 hover:text-slate-900'}`}><Icon size={17}/><span className="hidden lg:inline">{label}</span></button>)}
    </div>
    <div className="hidden items-center gap-1 md:flex"><button disabled={!canUndo} onClick={undo} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" title="Undo"><Undo2 size={19}/></button><button disabled={!canRedo} onClick={redo} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" title="Redo"><Redo2 size={19}/></button></div>
    <button onClick={onDownload} disabled={downloading} className="flex items-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-3.5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"><Download size={17}/><span className="hidden sm:inline">{downloading?'Preparing…':'Download'}</span></button>
  </header>
}
