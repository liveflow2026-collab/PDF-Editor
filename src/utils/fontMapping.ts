import { StandardFonts } from 'pdf-lib'

export const getStandardFont = (fontName = '', fontWeight = 400, fontStyle = 'normal'): StandardFonts => {
  const name = fontName.toLowerCase()
  const bold = fontWeight >= 600 || /bold|black|semibold|demi/.test(name)
  const italic = fontStyle === 'italic' || /italic|oblique/.test(name)
  if (name.includes('courier') || name.includes('mono')) return bold ? (italic ? StandardFonts.CourierBoldOblique : StandardFonts.CourierBold) : (italic ? StandardFonts.CourierOblique : StandardFonts.Courier)
  if (name.includes('times') || name.includes('serif')) return bold ? (italic ? StandardFonts.TimesRomanBoldItalic : StandardFonts.TimesRomanBold) : (italic ? StandardFonts.TimesRomanItalic : StandardFonts.TimesRoman)
  return bold ? (italic ? StandardFonts.HelveticaBoldOblique : StandardFonts.HelveticaBold) : (italic ? StandardFonts.HelveticaOblique : StandardFonts.Helvetica)
}

export const getCanvasFontFamily = (fontName = '') => {
  const name = fontName.toLowerCase()
  if (name.includes('courier') || name.includes('mono')) return 'ui-monospace, monospace'
  if (name.includes('sans')) return 'Arial, sans-serif'
  if (name.includes('times') || name.includes('serif')) return 'Georgia, serif'
  return 'Arial, sans-serif'
}
