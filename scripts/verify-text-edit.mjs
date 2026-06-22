import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } })
const WHITE_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zk1sAAAAASUVORK5CYII='
const cases = [
  { file: 'sample-white-bg.pdf', original: 'John Smith', replacement: 'David Kumar', color: '#000000' },
  { file: 'sample-colored-text.pdf', original: 'Red balance', replacement: 'Red updated', color: '#ff0000' },
  { file: 'sample-gradient-bg.pdf', original: 'Gradient Customer', replacement: 'Gradient Updated', color: '#ffffff' },
]

try {
  const { extractTextBlocks } = await server.ssrLoadModule('/src/utils/pdfTextExtractor.ts')
  const { exportEditedPdf } = await server.ssrLoadModule('/src/utils/pdfExporter.ts')

  for (const testCase of cases) {
    const fileBytes = await readFile(new URL(`../public/test-pdfs/${testCase.file}`, import.meta.url))
    const source = fileBytes.buffer.slice(fileBytes.byteOffset, fileBytes.byteOffset + fileBytes.byteLength)
    for (const scale of [1, 1.35, 1.8]) {
      const sourcePdf = await getDocument({ data: new Uint8Array(source.slice(0)) }).promise
      const sourcePage = await sourcePdf.getPage(1)
      const viewport = sourcePage.getViewport({ scale })
      const blocks = await extractTextBlocks(sourcePage, scale)
      const target = blocks.find(block => block.text === testCase.original)
      if (!target) throw new Error(`${testCase.file}: “${testCase.original}” was not detected`)
      if (target.detectedColor.toLowerCase() !== testCase.color) throw new Error(`${testCase.file}: expected ${testCase.color}, detected ${target.detectedColor}`)

      const editedBytes = await exportEditedPdf(source, [{
        kind: 'replace', id: `replace-${target.id}`, sourceBlockId: target.id,
        page: 1, originalText: target.text, text: testCase.replacement,
        x: target.x, y: target.y, width: target.width, height: target.height,
        fontSize: target.fontSize, rotation: target.rotation, fontName: target.fontName,
        fontFamily: target.fontFamily, fontWeight: target.fontWeight, fontStyle: target.fontStyle,
        color: target.detectedColor,
        backgroundPatch: { dataUrl: WHITE_PIXEL, x: target.x - 2, y: target.y - 2, width: target.width + 4, height: target.height + 4, padding: 2 },
      }], [{ width: viewport.width, height: viewport.height }])

      const reopened = await getDocument({ data: editedBytes.slice() }).promise
      const reopenedPage = await reopened.getPage(1)
      const reopenedBlocks = await extractTextBlocks(reopenedPage, scale)
      const replacement = reopenedBlocks.find(block => block.text === testCase.replacement)
      if (!replacement) throw new Error(`${testCase.file}: exported replacement was not found after reopen`)
      if (replacement.detectedColor.toLowerCase() !== testCase.color) throw new Error(`${testCase.file}: exported color changed to ${replacement.detectedColor}`)
      if (Math.abs(replacement.x - target.x) > 1.1 || Math.abs(replacement.y - target.y) > 1.1) throw new Error(`${testCase.file}: coordinate shift at ${scale}x`)
    }
    console.log(`PASS ${testCase.file}: color ${testCase.color}, background patch embedded, coordinates stable at 1x/1.35x/1.8x.`)
  }
} finally {
  await server.close()
}
