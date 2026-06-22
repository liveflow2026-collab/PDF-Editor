from pathlib import Path
import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "public" / "test-pdfs"
output = ROOT / "tmp" / "pdfs"
output.mkdir(parents=True, exist_ok=True)

for pdf_path in sorted(source.glob("*.pdf")):
    document = pdfium.PdfDocument(pdf_path)
    bitmap = document[0].render(scale=2)
    target = output / f"{pdf_path.stem}.png"
    bitmap.to_pil().save(target)
    print(target)
