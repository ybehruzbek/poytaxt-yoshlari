/** JPEG rasmlardan PDF. O‘lchamlar millimetrda, koordinata boshi — varaqning yuqori chap burchagi. */
const PT = 72 / 25.4
const n3 = (x: number) => (x * PT).toFixed(3)

export const KARTA_MM = { w: 85.6, h: 54 } // bank kartasi o‘lchami (ISO/IEC 7810 ID-1)

type Rasm = { jpeg: Buffer; w: number; h: number }
type Joy = { rasm: number; x: number; y: number; w: number; h: number }
/** `chiziq` — [x1, y1, x2, y2]; `uzuq` — bukish chizig‘i */
type Varaq = { w: number; h: number; joylar: Joy[]; chiziq?: [number, number, number, number][]; uzuq?: [number, number, number, number][] }

export function pdfYasa(rasmlar: Rasm[], varaqlar: Varaq[], sarlavha: string): Buffer {
  const qism: Buffer[] = []
  const joy: number[] = []
  let uzun = 0
  const yoz = (b: Buffer | string) => {
    const x = typeof b === 'string' ? Buffer.from(b, 'latin1') : b
    qism.push(x)
    uzun += x.length
  }
  const obyekt = (n: number, ...ich: (Buffer | string)[]) => {
    joy[n] = uzun
    yoz(`${n} 0 obj\n`)
    ich.forEach(yoz)
    yoz('\nendobj\n')
  }
  const rasmN = (i: number) => 4 + i
  const varaqN = (i: number) => 4 + rasmlar.length + i * 2
  yoz('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
  // chop etish oynasida “varaqqa moslash” o‘rniga haqiqiy o‘lcham taklif qilinadi
  obyekt(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>')
  obyekt(2, `<< /Type /Pages /Count ${varaqlar.length} /Kids [${varaqlar.map((_, i) => `${varaqN(i)} 0 R`).join(' ')}] >>`)
  obyekt(3, `<< /Title <feff${Buffer.from(sarlavha, 'utf16le').swap16().toString('hex')}> >>`)
  rasmlar.forEach((r, i) =>
    obyekt(rasmN(i), `<< /Type /XObject /Subtype /Image /Width ${r.w} /Height ${r.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${r.jpeg.length} >>\nstream\n`, r.jpeg, '\nendstream'),
  )
  varaqlar.forEach((v, i) => {
    const chiz = (l: [number, number, number, number][]) => l.map(([a, b, c, d]) => `${n3(a)} ${n3(v.h - b)} m ${n3(c)} ${n3(v.h - d)} l S`).join('\n')
    const ich = [
      ...v.joylar.map((j) => `q ${n3(j.w)} 0 0 ${n3(j.h)} ${n3(j.x)} ${n3(v.h - j.y - j.h)} cm /R${j.rasm} Do Q`),
      v.chiziq?.length ? `q 0.35 w 0.35 G\n${chiz(v.chiziq)}\nQ` : '',
      v.uzuq?.length ? `q 0.35 w 0.35 G [3 2] 0 d\n${chiz(v.uzuq)}\nQ` : '',
    ]
      .filter(Boolean)
      .join('\n')
    const kerak = [...new Set(v.joylar.map((j) => j.rasm))].map((r) => `/R${r} ${rasmN(r)} 0 R`).join(' ')
    obyekt(varaqN(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n3(v.w)} ${n3(v.h)}] /Resources << /XObject << ${kerak} >> >> /Contents ${varaqN(i) + 1} 0 R >>`)
    obyekt(varaqN(i) + 1, `<< /Length ${ich.length} >>\nstream\n${ich}\nendstream`)
  })
  const xref = uzun
  yoz(`xref\n0 ${joy.length}\n0000000000 65535 f \n${joy.slice(1).map((j) => `${String(j).padStart(10, '0')} 00000 n \n`).join('')}`)
  yoz(`trailer\n<< /Size ${joy.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return Buffer.concat(qism)
}

/** Karta printeri yoki bosmaxona uchun: 2 sahifa, har biri karta o‘lchamida */
export const kartaPdf = (r: [Rasm, Rasm], sarlavha: string) =>
  pdfYasa(r, r.map((_, i) => ({ ...KARTA_MM, joylar: [{ rasm: i, x: 0, y: 0, ...KARTA_MM }] })), sarlavha)

/** Oddiy printer uchun: A4 varaqda old va orqa tomon yonma-yon, haqiqiy o‘lchamda; qirqish belgilari va bukish chizig‘i */
export function a4Pdf(r: [Rasm, Rasm], sarlavha: string): Buffer {
  const { w, h } = KARTA_MM
  const x = (210 - 2 * w) / 2
  const y = 25
  const [o, b, i] = [x + 2 * w, y + h, x + w] // o‘ng, past, o‘rta
  return pdfYasa(
    r,
    [
      {
        w: 210,
        h: 297,
        joylar: r.map((_, k) => ({ rasm: k, x: x + k * w, y, w, h })),
        chiziq: [y, b].flatMap((q) => [[x - 8, q, x - 2, q], [o + 2, q, o + 8, q]] as [number, number, number, number][]).concat([x, o].flatMap((q) => [[q, y - 8, q, y - 2], [q, b + 2, q, b + 8]] as [number, number, number, number][])),
        uzuq: [[i, y - 12, i, y - 1], [i, b + 1, i, b + 12]],
      },
    ],
    sarlavha,
  )
}
