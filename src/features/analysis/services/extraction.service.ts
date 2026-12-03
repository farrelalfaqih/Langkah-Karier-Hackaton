import { ExtractionError } from '../utils/errors'

export interface ExtractionResult {
  text: string
  pageCount: number
  pages: Array<{ pageNumber: number; text: string }>
}

interface TextItemBox {
  str: string
  x: number
  y: number
  w: number
  h: number
}

interface PdfPageProxy {
  getViewport(opts: { scale: number }): { width: number; height: number }
  getTextContent(opts?: { includeMarkedContent?: boolean; disableNormalization?: boolean }): Promise<{
    items: Array<{ str?: string; transform?: number[]; width?: number }>
  }>
}

interface PdfDocProxy {
  numPages: number
  getPage(pageNumber: number): Promise<PdfPageProxy>
}

interface PDFParser {
  load?(): Promise<PdfDocProxy>
  getText(): Promise<{ text: string; pages: Array<{ num: number; text: string }> }>
  getScreenshot(options: {
    desiredWidth: number
    imageDataUrl: boolean
    imageBuffer: boolean
    first: number
    partial?: number[]
  }): Promise<{ pages: Array<{ dataUrl?: string; pageNumber: number }> }>
  destroy(): Promise<void>
}

function joinVisualLine(lineItems: TextItemBox[]): string {
  const sorted = [...lineItems].sort((a, b) => a.x - b.x)
  let out = ''
  let prevEnd: number | null = null
  for (const item of sorted) {
    if (prevEnd !== null) {
      const gap = item.x - prevEnd
      const spaceThreshold = Math.max(1.5, item.h * 0.18)
      if (gap > spaceThreshold && !out.endsWith(' ') && !item.str.startsWith(' ')) {
        out += ' '
      }
    }
    out += item.str
    prevEnd = item.x + item.w
  }
  return out.replace(/\s+/g, ' ').trim()
}

function extractLinesFromItems(items: TextItemBox[]): string[] {
  if (items.length === 0) return []
  const sorted = [...items].sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x))
  const lines: string[] = []
  let currentLine: TextItemBox[] = []
  let currentY: number | null = null

  for (const item of sorted) {
    if (currentY === null || Math.abs(item.y - currentY) > 4) {
      if (currentLine.length > 0) {
        const joined = joinVisualLine(currentLine)
        if (joined) lines.push(joined)
      }
      currentLine = [item]
      currentY = item.y
    } else {
      currentLine.push(item)
    }
  }
  if (currentLine.length > 0) {
    const joined = joinVisualLine(currentLine)
    if (joined) lines.push(joined)
  }
  return lines
}

function detectTwoColumnSplit(items: TextItemBox[], pageWidth: number, pageHeight: number): number | null {
  const minX = pageWidth * 0.25
  const maxX = pageWidth * 0.60
  let bestSplit: number | null = null
  let bestScore = 0

  for (let x = minX; x <= maxX; x += 4) {
    const crossing = items.filter(it => it.x < x - 2 && it.x + it.w > x + 2)
    if (crossing.length > 2) continue
    const left = items.filter(it => it.x + it.w <= x + 2)
    const right = items.filter(it => it.x >= x - 2)
    if (left.length < 10 || right.length < 10) continue
    const leftSpan = Math.max(...left.map(i => i.y)) - Math.min(...left.map(i => i.y))
    const rightSpan = Math.max(...right.map(i => i.y)) - Math.min(...right.map(i => i.y))
    if (leftSpan > pageHeight * 0.35 && rightSpan > pageHeight * 0.35) {
      const score = Math.min(left.length, right.length)
      if (score > bestScore) {
        bestScore = score
        bestSplit = x
      }
    }
  }
  return bestSplit
}

async function extractVisuallyOrderedPages(parser: PDFParser): Promise<Array<{ pageNumber: number; text: string }> | null> {
  if (typeof parser.load !== 'function') return null
  const doc = await parser.load()
  const pages: Array<{ pageNumber: number; text: string }> = []

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent({ includeMarkedContent: false, disableNormalization: false })
    const items: TextItemBox[] = content.items
      .filter((it): it is { str: string; transform: number[]; width?: number } =>
        typeof it.str === 'string' && it.str.trim().length > 0 && Array.isArray(it.transform) && it.transform.length >= 6,
      )
      .map(it => ({
        str: it.str,
        x: it.transform[4],
        y: viewport.height - it.transform[5],
        w: it.width ?? 0,
        h: Math.abs(it.transform[3]) || 10,
      }))

    if (items.length === 0) {
      pages.push({ pageNumber, text: '' })
      continue
    }

    const splitX = detectTwoColumnSplit(items, viewport.width, viewport.height)
    let lines: string[]
    if (splitX !== null) {
      const crossingY = items
        .filter(it => it.x < splitX - 2 && it.x + it.w > splitX + 2)
        .map(it => it.y)
      const headerCutoffY = crossingY.length > 0 ? Math.max(...crossingY) + 4 : -Infinity
      const headerItems = items.filter(it => it.y <= headerCutoffY)
      const leftItems = items.filter(it => it.y > headerCutoffY && it.x < splitX)
      const rightItems = items.filter(it => it.y > headerCutoffY && it.x >= splitX)
      lines = [
        ...extractLinesFromItems(headerItems),
        ...extractLinesFromItems(leftItems),
        ...extractLinesFromItems(rightItems),
      ]
    } else {
      lines = extractLinesFromItems(items)
    }

    pages.push({ pageNumber, text: lines.join('\n') })
  }

  return pages
}

type PDFParserConstructor = new (opts: { data: Buffer }) => PDFParser

function getPDFParser(): PDFParserConstructor {
  // Use require() to avoid Next.js ESM/CJS interop issues with pdf-parse.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('pdf-parse') as { PDFParse: PDFParserConstructor }).PDFParse
}

export async function extractCVText(buffer: Buffer): Promise<ExtractionResult> {
  let parser: PDFParser | undefined

  try {
    const PDFParse = getPDFParser()
    parser = new PDFParse({ data: buffer })
    const visualPages = await extractVisuallyOrderedPages(parser).catch(() => null)
    if (visualPages && visualPages.length > 0) {
      return {
        text: visualPages.map(p => p.text).join('\n\n'),
        pageCount: visualPages.length,
        pages: visualPages,
      }
    }
    const result = await parser.getText()
    return {
      text: result.text ?? '',
      pageCount: result.pages?.length ?? 0,
      pages: (result.pages ?? []).map(page => ({
        pageNumber: page.num,
        text: page.text ?? '',
      })),
    }
  } catch (error) {
    console.error('[extraction.service] PDF parse error:', error)
    throw new ExtractionError(
      'Gagal membaca isi PDF. Pastikan file tidak terenkripsi atau rusak.',
      error
    )
  } finally {
    await parser?.destroy().catch(() => undefined)
  }
}

export async function renderCVPages(
  buffer: Buffer,
  pageCount: number,
  selectedPages?: number[],
): Promise<string[]> {
  let parser: PDFParser | undefined

  try {
    const PDFParse = getPDFParser()
    parser = new PDFParse({ data: buffer })

    const result = await parser.getScreenshot({
      desiredWidth: 1400,
      imageDataUrl: true,
      imageBuffer: false,
      first: Math.min(Math.max(pageCount, 1), 10),
      partial: selectedPages,
    })

    return result.pages
      .map((page) => page.dataUrl)
      .filter((dataUrl): dataUrl is string => Boolean(dataUrl))
  } catch (error) {
    console.error('[extraction.service] PDF render error:', error)
    throw new ExtractionError(
      'Gagal menyiapkan tampilan halaman PDF untuk dibaca AI.',
      error,
    )
  } finally {
    await parser?.destroy().catch(() => undefined)
  }
}

/** Render only pages that need visual recovery, preserving page order. */
export async function renderSelectedCVPages(buffer: Buffer, pageNumbers: number[]): Promise<string[]> {
  const pages = [...new Set(pageNumbers)].sort((a, b) => a - b)
  if (pages.length === 0 || pages.some(page => !Number.isInteger(page) || page < 1 || page > 10)) {
    throw new ExtractionError('Nomor halaman pemulihan CV tidak valid.')
  }
  const images = await renderCVPages(buffer, pages[pages.length - 1], pages)
  if (images.length !== pages.length) {
    throw new ExtractionError('Sebagian halaman yang perlu diperiksa tidak dapat ditampilkan.')
  }
  return images
}

export function shouldUseVision(text: string): boolean {
  // If extracted text is suspiciously short, the PDF is likely scanned/image-only
  return text.trim().length < 100
}

/** Never silently send only the first ten pages of a longer scan to the reader. */
export async function renderAllCVPages(buffer: Buffer, pageCount: number): Promise<string[]> {
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 10) {
    throw new ExtractionError('CV scan harus memiliki 1–10 halaman agar seluruh halaman dapat dibaca; file tidak dikirim sebagian.')
  }
  const images = await renderCVPages(buffer, pageCount)
  if (images.length !== pageCount) {
    throw new ExtractionError('Tidak semua halaman PDF berhasil disiapkan untuk pembacaan visual; file tidak dikirim sebagian.')
  }
  return images
}
