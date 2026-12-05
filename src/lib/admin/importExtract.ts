import { detectImportKind } from './courseImport'

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  // Vite-friendly worker URL
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ;(pdfjs as any).GlobalWorkerOptions.workerSrc = (worker as any).default || worker
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await (pdfjs as any).getDocument({ data }).promise
  const parts: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const text = (content.items || []).map((it: any) => it.str || '').join(' ')
    if (text.trim()) parts.push(text.trim())
  }
  return parts.join('\n\n')
}

async function extractDocx(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  // minimal zip scan for word/document.xml
  const view = new DataView(buf)
  const decoder = new TextDecoder()
  // Very small fallback: if it's actually zip xml, try to decode whole thing; else use DOMParser on text.
  // Properly extract via DecompressionStream when available.
  const tryDecompress = async (compressed: Uint8Array): Promise<string | null> => {
    try {
      if (typeof DecompressionStream === 'undefined') return null
      const ds = new DecompressionStream('deflate-raw')
      const stream = new Blob([compressed as any]).stream().pipeThrough(ds)
      const ab = await new Response(stream).arrayBuffer()
      return decoder.decode(ab)
    } catch { return null }
  }
  // parse local file headers
  let pos = 0
  while (pos < bytes.length - 30) {
    if (view.getUint32(pos, true) !== 0x04034b50) break
    const nameLen = view.getUint16(pos + 26, true)
    const extraLen = view.getUint16(pos + 28, true)
    const method = view.getUint16(pos + 8, true)
    const compSize = view.getUint32(pos + 18, true)
    const nameStart = pos + 30
    const name = decoder.decode(bytes.slice(nameStart, nameStart + nameLen))
    const dataStart = nameStart + nameLen + extraLen
    const data = bytes.slice(dataStart, dataStart + compSize)
    pos = dataStart + compSize
    if (name === 'word/document.xml') {
      let xml = ''
      if (method === 0) xml = decoder.decode(data)
      else if (method === 8) xml = (await tryDecompress(data)) || ''
      if (!xml) break
      const doc = new DOMParser().parseFromString(xml, 'application/xml')
      const nodes = Array.from(doc.getElementsByTagName('*')).filter(n => n.localName === 'p' || n.localName === 't')
      let out: string[] = []
      let para = ''
      for (const n of nodes) {
        if (n.localName === 'p') { if (para.trim()) out.push(para.replace(/\s+/g, ' ').trim()); para = '' }
        if (n.localName === 't') para += (n.textContent || '') + ' '
      }
      if (para.trim()) out.push(para.replace(/\s+/g, ' ').trim())
      if (out.length) return out.join('\n\n')
    }
  }
  // fallback
  const raw = decoder.decode(bytes)
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export async function extractTextFromImportFile(file: File): Promise<string> {
  const kind = detectImportKind(file.name)
  if (kind === 'pdf') return extractPdf(file)
  if (kind === 'docx') return extractDocx(file)
  return await file.text()
}
