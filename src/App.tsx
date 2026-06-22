import { lazy, Suspense, useEffect, useState } from 'react'
import LandingPage from './components/LandingPage'

const PdfEditor = lazy(() => import('./components/PdfEditor'))

export default function App() {
  const [file, setFile] = useState<File | null>(null)
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const fixture = new URLSearchParams(window.location.search).get('testPdf')
    if (!fixture || !/^[a-z0-9-]+\.pdf$/i.test(fixture)) return
    fetch(`/test-pdfs/${fixture}`).then(async response => {
      if (!response.ok) throw new Error(`Test PDF not found: ${fixture}`)
      setFile(new File([await response.blob()], fixture, { type: 'application/pdf' }))
    }).catch(error => console.error('[EditPDF] Unable to load test fixture', error))
  }, [])
  return file ? <Suspense fallback={<div className="grid min-h-screen place-items-center bg-slate-50 font-semibold text-slate-500">Loading editor…</div>}><PdfEditor file={file} onClose={() => setFile(null)} /></Suspense> : <LandingPage onUpload={setFile} />
}
