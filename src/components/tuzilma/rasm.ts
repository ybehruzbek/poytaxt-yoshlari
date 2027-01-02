/** Brauzerda rasm tayyorlash: serverga kichraytirilgani boradi, odam natijani yuborishdan oldin ko‘radi */
const och = (f: File) =>
  new Promise<HTMLImageElement>((ok, yoq) => {
    const u = URL.createObjectURL(f)
    const i = new Image()
    i.onload = () => (URL.revokeObjectURL(u), ok(i))
    i.onerror = () => (URL.revokeObjectURL(u), yoq(new Error('rasm ochilmadi')))
    i.src = u
  })
function chiz(i: HTMLImageElement, eng: number): HTMLCanvasElement {
  const k = Math.min(1, eng / Math.max(i.naturalWidth, i.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(i.naturalWidth * k))
  c.height = Math.max(1, Math.round(i.naturalHeight * k))
  c.getContext('2d', { willReadFrequently: true })!.drawImage(i, 0, 0, c.width, c.height)
  return c
}
const fayl = (c: HTMLCanvasElement, nom: string, tur: string, sifat?: number) => new Promise<File>((ok, yoq) => c.toBlob((b) => (b ? ok(new File([b], nom, { type: tur })) : yoq(new Error('rasm'))), tur, sifat))

export const suratKichrayt = async (f: File): Promise<File> => fayl(chiz(await och(f), 1800), 'surat.jpg', 'image/jpeg', 0.86)

/**
 * Chetdan boshlab bir xil rangli fonni shaffof qiladi. Logotip ichidagi shu rangli joylarga tegmaydi: faqat chet bilan tutashgan
 * qism olinadi. Fon bir xil bo‘lmasa (surat, naqsh), rasm o‘zgarmaydi.
 */
export function fonniOl(d: Uint8ClampedArray, w: number, h: number): 'olindi' | 'shaffof' | 'murakkab' {
  const chet: number[] = []
  for (let x = 0; x < w; x++) chet.push(x, (h - 1) * w + x)
  for (let y = 1; y < h - 1; y++) chet.push(y * w, y * w + w - 1)
  if (chet.filter((p) => d[p * 4 + 3] < 20).length > chet.length * 0.5) return 'shaffof'
  // fon rangi — chetdagi piksellarning o‘rtanchasi: chetga tegib turgan belgi uni buzmaydi
  const orta = [0, 1, 2].map((k) => chet.map((p) => d[p * 4 + k]).sort((a, b) => a - b)[chet.length >> 1])
  const farq = (p: number) => Math.hypot(d[p * 4] - orta[0], d[p * 4 + 1] - orta[1], d[p * 4 + 2] - orta[2])
  if (chet.filter((p) => farq(p) < 36).length < chet.length * 0.7) return 'murakkab'
  const fon = new Uint8Array(w * h)
  const navbat = chet.filter((p) => farq(p) < 36)
  for (const p of navbat) fon[p] = 1
  for (let i = 0; i < navbat.length; i++) {
    const p = navbat[i]
    const x = p % w
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
      if (q >= 0 && q < w * h && !fon[q] && farq(q) < 36) {
        fon[q] = 1
        navbat.push(q)
      }
  }
  for (let p = 0; p < w * h; p++) {
    if (fon[p]) {
      d[p * 4 + 3] = 0
      continue
    }
    // chegara: fon bilan aralashgan piksel yarim shaffof bo‘ladi va fon tusidan tozalanadi, atrofida oq hoshiya qolmaydi
    const x = p % w
    if (!((x > 0 && fon[p - 1]) || (x < w - 1 && fon[p + 1]) || fon[p - w] || fon[p + w])) continue
    const a = Math.min(1, Math.max(0.15, farq(p) / 150))
    for (const k of [0, 1, 2]) d[p * 4 + k] = (d[p * 4 + k] - orta[k] * (1 - a)) / a
    d[p * 4 + 3] = Math.round(d[p * 4 + 3] * a)
  }
  return 'olindi'
}

/** Logotip: 600 px gacha, xohlasa foni olingan, chetidagi bo‘sh joyi kesilgan PNG */
export async function logoTayyorla(f: File, fonsiz: boolean): Promise<{ fayl: File; holat: 'olindi' | 'shaffof' | 'murakkab' | 'asl' }> {
  const i = await och(f)
  if (Math.min(i.naturalWidth, i.naturalHeight) < 100) throw new Error('kichik')
  const c = chiz(i, 600)
  const g = c.getContext('2d', { willReadFrequently: true })!
  const r = g.getImageData(0, 0, c.width, c.height)
  const holat = fonsiz ? fonniOl(r.data, c.width, c.height) : 'asl'
  let [x1, y1, x2, y2] = [c.width, c.height, 0, 0]
  for (let p = 0; p < c.width * c.height; p++)
    if (r.data[p * 4 + 3] > 12) {
      const [x, y] = [p % c.width, Math.floor(p / c.width)]
      x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y)
    }
  if (x2 <= x1 || y2 <= y1) return { fayl: await fayl(c, 'logo.png', 'image/png'), holat: 'murakkab' }
  g.putImageData(r, 0, 0)
  const k = document.createElement('canvas')
  k.width = Math.max(100, x2 - x1 + 1)
  k.height = Math.max(100, y2 - y1 + 1)
  k.getContext('2d')!.drawImage(c, x1, y1, x2 - x1 + 1, y2 - y1 + 1, Math.round((k.width - (x2 - x1 + 1)) / 2), Math.round((k.height - (y2 - y1 + 1)) / 2), x2 - x1 + 1, y2 - y1 + 1)
  return { fayl: await fayl(k, 'logo.png', 'image/png'), holat }
}
