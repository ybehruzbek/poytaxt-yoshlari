/** JPEG rasmlardan PDF: har rasm — bitta sahifa. Karta o‘lchami 85,6 × 54 mm (bank kartasi). */
const PT = 72 / 25.4

export function rasmlarPdf(rasmlar: { jpeg: Buffer; w: number; h: number }[], mm: { w: number; h: number }, sarlavha: string): Buffer {
  const W = (mm.w * PT).toFixed(3)
  const H = (mm.h * PT).toFixed(3)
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
  yoz('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
  obyekt(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obyekt(2, `<< /Type /Pages /Count ${rasmlar.length} /Kids [${rasmlar.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`)
  obyekt(3, `<< /Title <feff${Buffer.from(sarlavha, 'utf16le').swap16().toString('hex')}> >>`)
  rasmlar.forEach((r, i) => {
    const n = 4 + i * 3
    const chiz = `q ${W} 0 0 ${H} 0 0 cm /R Do Q`
    obyekt(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /R ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`)
    obyekt(n + 1, `<< /Length ${chiz.length} >>\nstream\n${chiz}\nendstream`)
    obyekt(n + 2, `<< /Type /XObject /Subtype /Image /Width ${r.w} /Height ${r.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${r.jpeg.length} >>\nstream\n`, r.jpeg, '\nendstream')
  })
  const xref = uzun
  yoz(`xref\n0 ${joy.length}\n0000000000 65535 f \n${joy.slice(1).map((j) => `${String(j).padStart(10, '0')} 00000 n \n`).join('')}`)
  yoz(`trailer\n<< /Size ${joy.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return Buffer.concat(qism)
}
