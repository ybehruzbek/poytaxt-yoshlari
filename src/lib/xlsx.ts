import { deflateRawSync } from 'node:zlib'

/**
 * Eng sodda Excel fayl (.xlsx): bitta varaq, sarlavha qatori qalin va qotirilgan, saralash tugmalari bor.
 * Matn matn bo‘lib yoziladi (son turidagi qiymatgina son bo‘ladi, uni qo‘shish va saralash mumkin): “=…” bilan boshlangan ism formula bo‘lib ishga tushmaydi, telefon va raqam buzilmaydi.
 */
const JADVAL = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b: Buffer) => {
  let c = 0xffffffff
  for (const x of b) c = JADVAL[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const esc = (s: string) =>
  s
    // XML’da taqiqlangan boshqaruv belgilari va juftsiz surrogatlar tashlanadi
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
const ustun = (i: number): string => (i >= 26 ? ustun(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

function zip(fayllar: [string, string][]): Buffer {
  const qism: Buffer[] = []
  const royxat: Buffer[] = []
  let joy = 0
  for (const [nom, matn] of fayllar) {
    const n = Buffer.from(nom)
    const xom = Buffer.from(matn)
    const siq = deflateRawSync(xom)
    const h = Buffer.alloc(26)
    h.writeUInt16LE(20, 0)
    h.writeUInt16LE(0x0800, 2)
    h.writeUInt16LE(8, 4)
    h.writeUInt16LE(0x21, 8) // 1980-01-01
    h.writeUInt32LE(crc(xom), 10)
    h.writeUInt32LE(siq.length, 14)
    h.writeUInt32LE(xom.length, 18)
    h.writeUInt16LE(n.length, 22)
    qism.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, siq)
    const oxir = Buffer.alloc(14)
    oxir.writeUInt32LE(joy, 10)
    royxat.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, oxir.subarray(0, 14), n)
    joy += 30 + n.length + siq.length
  }
  const r = Buffer.concat(royxat)
  const e = Buffer.alloc(18)
  e.writeUInt16LE(fayllar.length, 4)
  e.writeUInt16LE(fayllar.length, 6)
  e.writeUInt32LE(r.length, 8)
  e.writeUInt32LE(joy, 12)
  return Buffer.concat([...qism, r, Buffer.from('PK\x05\x06', 'latin1'), e])
}

export function xlsx(varaq: string, sarlavha: { t: string; eni: number }[], qatorlar: (string | number)[][]): Buffer {
  const B = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const P = 'http://schemas.openxmlformats.org/package/2006'
  const q = (v: (string | number)[], i: number) =>
    `<row r="${i}">${v.map((x, k) => (typeof x === 'number' ? (Number.isFinite(x) ? `<c r="${ustun(k)}${i}"><v>${x}</v></c>` : '') : x ? `<c r="${ustun(k)}${i}" t="inlineStr"${i === 1 ? ' s="1"' : ''}><is><t xml:space="preserve">${esc(x.slice(0, 32000))}</t></is></c>` : '')).join('')}</row>`
  const hudud = `A1:${ustun(sarlavha.length - 1)}${qatorlar.length + 1}`
  return zip([
    ['[Content_Types].xml', `${B}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${B}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${B}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${esc(varaq.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${B}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${B}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${B}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sarlavha.map((s, i) => `<col min="${i + 1}" max="${i + 1}" width="${s.eni}" customWidth="1"/>`).join('')}</cols><sheetData>${q(sarlavha.map((s) => s.t), 1)}${qatorlar.map((v, i) => q(v, i + 2)).join('')}</sheetData><autoFilter ref="${hudud}"/></worksheet>`],
  ])
}
