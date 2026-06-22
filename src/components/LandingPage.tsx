import { useRef, useState } from 'react'
import { FileText, ShieldCheck, Upload, Zap } from 'lucide-react'

export default function LandingPage({ onUpload }: { onUpload: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const accept = (file?: File) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) { setError('Please choose a PDF file.'); return }
    setError(''); onUpload(file)
  }
  return <main className="min-h-screen bg-white">
    <header className="mx-auto flex h-20 max-w-7xl items-center px-5 sm:px-8">
      <a href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-slate-900" aria-label="EditPDF home">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white"><FileText size={20}/></span> EditPDF
      </a>
    </header>
    <section className="relative overflow-hidden border-y border-slate-100 bg-slate-50 px-5 py-16 sm:py-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-blue-100/60 blur-3xl" />
      <div className="relative mx-auto max-w-4xl text-center">
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-blue-700"><Zap size={15}/> Fast, free & private</span>
        <h1 className="text-4xl font-black tracking-tight text-slate-950 sm:text-6xl">Edit PDF Online</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">Upload a PDF and edit existing text, add text, images, signatures, and annotations.</p>
        <div onDragOver={e => {e.preventDefault();setDragging(true)}} onDragLeave={() => setDragging(false)} onDrop={e => {e.preventDefault();setDragging(false);accept(e.dataTransfer.files[0])}}
          className={`mx-auto mt-10 max-w-2xl rounded-3xl border-2 border-dashed p-7 transition-all sm:p-12 ${dragging ? 'scale-[1.01] border-blue-500 bg-blue-50 shadow-xl shadow-blue-100' : 'border-slate-300 bg-white shadow-lg shadow-slate-200/50 hover:border-blue-400'}`}>
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Upload size={29}/></div>
          <p className="mt-5 text-lg font-bold text-slate-900">Drop your PDF here</p>
          <p className="mt-1 text-sm text-slate-500">or choose a file from your device</p>
          <button onClick={() => inputRef.current?.click()} className="mt-6 rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700">Select PDF File</button>
          <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={e => accept(e.target.files?.[0])}/>
          {error && <p className="mt-4 text-sm font-medium text-red-600" role="alert">{error}</p>}
          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400"><ShieldCheck size={14}/> Files stay in your browser and are never uploaded</p>
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-5xl px-5 py-20" aria-labelledby="faq-title">
      <div className="text-center"><p className="text-sm font-bold uppercase tracking-widest text-blue-600">Good to know</p><h2 id="faq-title" className="mt-2 text-3xl font-extrabold text-slate-950">Frequently asked questions</h2></div>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {[['Is this PDF editor free?','Yes. There is no account, signup, or subscription required.'],['Are my files private?','Yes. Editing happens locally in your browser; your PDF is not sent to a server.'],['Can I edit existing PDF text?','Yes. Select detected text to visually replace it while preserving its position and size.']].map(([q,a]) => <article key={q} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h3 className="font-bold text-slate-900">{q}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{a}</p></article>)}
      </div>
    </section>
    <footer className="border-t border-slate-100 py-7 text-center text-sm text-slate-400">© {new Date().getFullYear()} EditPDF · Free online PDF editor</footer>
  </main>
}
