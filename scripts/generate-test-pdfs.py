from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import Color, black, white, red, blue, green, HexColor

OUT = Path(__file__).resolve().parents[1] / "public" / "test-pdfs"
OUT.mkdir(parents=True, exist_ok=True)
PAGE = (480, 240)

def base(pdf, title, background=white):
    c = canvas.Canvas(str(OUT / pdf), pagesize=PAGE, pageCompression=0)
    c.setFillColor(background)
    c.rect(0, 0, *PAGE, stroke=0, fill=1)
    c.setFillColor(HexColor("#64748b"))
    c.setFont("Helvetica-Bold", 10)
    c.drawString(36, 208, title.upper())
    return c

c = base("sample-white-bg.pdf", "White background")
c.setFillColor(black); c.setFont("Helvetica", 20); c.drawString(48, 135, "Name:")
c.setFont("Helvetica-Bold", 20); c.drawString(112, 135, "John Smith")
c.setFont("Helvetica", 11); c.setFillColor(HexColor("#64748b")); c.drawString(48, 102, "Edit the bold name and confirm the clean white background remains seamless.")
c.save()

c = base("sample-colored-text.pdf", "Colored text")
rows = [(red, "Red balance", 155), (blue, "Blue account", 115), (green, "Green approved", 75)]
for color, text, y in rows:
    c.setFillColor(color); c.setFont("Helvetica-Bold", 19); c.drawString(48, y, text)
c.save()

c = canvas.Canvas(str(OUT / "sample-gradient-bg.pdf"), pagesize=PAGE, pageCompression=0)
steps = 120
for i in range(steps):
    t = i / (steps - 1)
    c.setFillColor(Color(0.10 + 0.30*t, 0.24 + 0.08*t, 0.58 + 0.25*t))
    c.rect(i * PAGE[0] / steps, 0, PAGE[0] / steps + 1, PAGE[1], stroke=0, fill=1)
c.setFillColor(white); c.setFont("Helvetica-Bold", 10); c.drawString(36, 208, "GRADIENT BACKGROUND")
c.setFont("Helvetica-Bold", 21); c.drawString(48, 135, "Gradient Customer")
c.setFillColor(HexColor("#fde047")); c.setFont("Helvetica-BoldOblique", 17); c.drawString(48, 96, "Premium Plan")
c.save()

print(f"Created PDF fixtures in {OUT}")
