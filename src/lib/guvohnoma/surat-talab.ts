/**
 * Surat hujjat talabiga mosmi: fon oq va bir xil, odam kadr o‘rtasida va yetarlicha yirik. Brauzerda (tanlanishi bilan)
 * va serverda (qat’iy) bitta hisob ishlaydi. Kirish — 3×4 ga qirqilgan suratning 90×120 nusxasi.
 * Yuz tanib olinmaydi: qora ko‘zoynak yoki kiyim kabi holatlarni xodim panelda ko‘radi.
 */
export const TALAB_ENI = 90
export const TALAB_BOYI = 120
const W = TALAB_ENI
const H = TALAB_BOYI

export type SuratOlchovi = { /** ranglar o‘rtacha to‘yinganligi: oq-qora suratda 0 ga yaqin */ rang: number; yorug: number; birXil: number; ten: number; tepa: number; eni: number; markaz: number }

export function suratOlchovi(px: ArrayLike<number>, kanal: 3 | 4): SuratOlchovi {
  const at = (x: number, y: number) => (y * W + x) * kanal
  // fon: yuqori chet va yon chetlarning yuqori qismi (pastroqda soch va yelka chetga tegadi)
  const fon: number[] = []
  for (let y = 0; y < 54; y++) for (let x = 0; x < W; x++) if (y < 5 || x < 7 || x >= W - 7) fon.push(at(x, y))
  const orta = (k: number) => fon.map((i) => px[i + k]).sort((a, b) => a - b)[fon.length >> 1]
  const f = [orta(0), orta(1), orta(2)]
  const farq = (i: number) => Math.hypot(px[i] - f[0], px[i + 1] - f[1], px[i + 2] - f[2])
  const birXil = fon.filter((i) => farq(i) < 48).length / fon.length

  // odam: fondan ajralib turgan nuqtalar
  const qator = Array.from({ length: H }, (_, y) => {
    const xs: number[] = []
    for (let x = 0; x < W; x++) if (farq(at(x, y)) > 42) xs.push(x)
    return xs
  })
  const tepa = qator.findIndex((q, y) => q.length >= 7 && (qator[y + 2]?.length ?? 0) >= 7)
  const bosh = tepa < 0 ? [] : qator.slice(tepa, tepa + 30)
  const hamma = bosh.flat().sort((a, b) => a - b)
  let rang = 0
  for (let i = 0; i < W * H; i++) rang += Math.max(px[i * kanal], px[i * kanal + 1], px[i * kanal + 2]) - Math.min(px[i * kanal], px[i * kanal + 1], px[i * kanal + 2])
  return {
    rang: rang / (W * H),
    yorug: 0.299 * f[0] + 0.587 * f[1] + 0.114 * f[2],
    birXil,
    ten: Math.max(...f) - Math.min(...f),
    tepa: tepa < 0 ? 1 : tepa / H,
    eni: Math.max(0, ...bosh.map((q) => q.length)) / W,
    markaz: hamma.length ? hamma[hamma.length >> 1] / W : 0.5,
  }
}

/** Talabga mos bo‘lmasa — sababi, mos bo‘lsa — null */
export function suratXatosi(o: SuratOlchovi): string | null {
  if (o.yorug < 205 || o.ten > 30 || o.birXil < 0.9)
    return 'Surat foni oq va bir xil bo‘lishi kerak. Tabiat, xona, ko‘cha yoki bayroq fonida olingan surat qabul qilinmaydi. Hujjat uchun olingan 3×4 surat yuklang.'
  if (o.tepa < 0.02) return 'Suratda bosh to‘liq ko‘rinishi, tepasida biroz bo‘sh joy qolishi va orqada boshqa narsa bo‘lmasligi kerak.'
  if (o.tepa > 0.35 || o.eni < 0.24) return 'Suratda yuz juda kichik ko‘rinadi. Bosh va yelka yirik tushgan 3×4 surat yuklang.'
  if (o.markaz < 0.33 || o.markaz > 0.67) return 'Yuz surat o‘rtasida turishi kerak.'
  if (o.rang < 4) return 'Surat oq-qora. Rangli surat yuklang.'
  return null
}

/** Kadr hisoblanadigan nusxaning balandligi */
export const KADR_BOYI = 320
/** Hujjat suratidagi nisbat: bosh (tepadan iyakkacha) kadrning taxminan 74 foizi, tepasida 9 foiz bo‘sh joy */
const BOSH = 0.74
const TEPA = 0.09
export type Kadr = { x: number; y: number; w: number; h: number }

const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]
const teri = (r: number, g: number, b: number) => {
  const cb = 128 - 0.169 * r - 0.331 * g + 0.5 * b
  const cr = 128 + 0.5 * r - 0.419 * g - 0.081 * b
  return cb > 77 && cb < 128 && cr > 134 && cr < 175 && r > 60
}

/**
 * Suratning chetida qolgan ramka, chiziq yoki bo‘sh yo‘lak: skaner va ekran rasmlarida ko‘p uchraydi. Kesiladigan qismdan keyin qoladigan kadr qaytadi.
 * Faqat fondan ajralib turgan va butun chet bo‘ylab o‘tgan qator kesiladi, odamning sochi yoki yelkasi bunday bo‘lmaydi.
 */
export function chetKadri(px: ArrayLike<number>, w: number, h: number, kanal: 3 | 4): Kadr | null {
  const kul = (x: number, y: number) => {
    const i = (y * w + x) * kanal
    return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
  }
  const v: number[] = []
  for (let y = 0; y < h * 0.09; y++) for (let x = 0; x < w; x += 2) v.push(kul(x, y))
  const fon = median(v)
  const ulush = (n: number, f: (z: number) => number, mos: (d: number) => boolean) => {
    let m = 0
    for (let z = 0; z < n; z++) if (mos(Math.abs(f(z) - fon))) m++
    return m / n
  }
  const kes = (chegara: number, n: number, f: (k: number, z: number) => number) => {
    let r = -1
    for (let k = 0; k <= chegara; k++) if (ulush(n, (z) => f(k, z), (d) => d > 14) > 0.85) r = k
    if (r < 0) return 0
    // chiziq keskin tugaydi; asta o‘zgaradigan soya, ro‘mol yoki soch kesilmaydi
    const orta = (k: number) => {
      let j = 0
      for (let z = 0; z < n; z++) j += f(k, z)
      return j / n
    }
    return Math.abs(orta(r) - orta(r + 3)) > 9 && ulush(n, (z) => f(r + 3, z), (d) => d <= 14) > 0.6 ? r + 2 : 0
  }
  const yarmi = Math.round(h * 0.55)
  const t = kes(Math.round(h * 0.09), w, (k, z) => kul(z, k))
  const l = kes(Math.round(w * 0.05), yarmi, (k, z) => kul(k, z))
  const o = kes(Math.round(w * 0.05), yarmi, (k, z) => kul(w - 1 - k, z))
  // pastdagi bo‘sh yo‘lak: yelka tugagan joydan keyin faqat fon qolgan
  let p = 0
  while (p < h * 0.1 && ulush(w, (z) => kul(z, h - 1 - p), (d) => d <= 14) > 0.97) p++
  if (p >= h * 0.1) p = 0 // odam kadr o‘rtasida turibdi, buni bosh kattaligi hal qiladi
  if (p) p += 2
  return t || l || o || p ? { x: l / w, y: t / h, w: (w - l - o) / w, h: (h - t - p) / h } : null
}

/** Bir xil, lekin xira yoki tusli fon oqartiriladi: ranglar fonga qarab tekislanadi. Kerak bo‘lmasa yoki fon juda to‘q bo‘lsa — null */
export function oqlash(o: SuratOlchovi, fon: readonly [number, number, number]): [number, number, number] | null {
  if (o.birXil < 0.9 || o.yorug < 170 || (o.yorug >= 225 && o.ten <= 14)) return null
  const k = fon.map((f) => Math.min(1.45, 246 / Math.max(1, f))) as [number, number, number]
  return k
}
/** Chetlardagi fon rangi */
export function fonRangi(px: ArrayLike<number>, w: number, h: number, kanal: 3 | 4): [number, number, number] {
  const i: number[] = []
  for (let y = 0; y < h * 0.45; y++) for (let x = 0; x < w; x++) if (y < h * 0.04 || x < w * 0.07 || x >= w * 0.93) i.push((y * w + x) * kanal)
  return [0, 1, 2].map((k) => median(i.map((j) => px[j + k]))) as [number, number, number]
}

/**
 * Oq fondagi suratdan bosh va yelkani bir xil yiriklikda ajratadi: hamma guvohnomada yuz bir xil kattalikda chiqadi.
 * Natija 0–1 ulushlarda. Bosh ishonchli topilmasa — null, surat o‘rtasidan qirqiladi. Suratning o‘zi o‘zgartirilmaydi.
 */
export function hujjatKadri(px: ArrayLike<number>, w: number, h: number, kanal: 3 | 4): Kadr | null {
  const at = (x: number, y: number) => (y * w + x) * kanal
  const chet: number[] = []
  for (let x = 0; x < w; x++) for (let y = 0; y < 3; y++) chet.push(at(x, y))
  for (let y = 0; y < h * 0.35; y++) for (const x of [0, 1, w - 2, w - 1]) chet.push(at(x, y))
  const f = [0, 1, 2].map((k) => median(chet.map((i) => px[i + k])))
  if (Math.min(...f) < 190) return null
  const odam = (i: number) => Math.hypot(px[i] - f[0], px[i + 1] - f[1], px[i + 2] - f[2]) > 42

  // boshning tepasi: ketma-ket uch qatorda yetarli nuqta
  const son = Array.from({ length: h }, (_, y) => {
    let n = 0
    for (let x = 0; x < w; x++) if (odam(at(x, y))) n++
    return n
  })
  const tepa = son.findIndex((n, y) => n > w * 0.03 && son[y + 1] > w * 0.03 && son[y + 2] > w * 0.03)
  if (tepa < 0) return null

  // yuz: har bir qatorda teri rangidagi eng uzun bo‘lak (ko‘z va qosh kabi uzilishlar qo‘shib yuboriladi)
  const uzil = Math.max(3, Math.round(w * 0.05))
  const boluk = (y: number): [number, number] => {
    let eng: [number, number] = [0, 0]
    let b = -1
    let o = -1
    for (let x = 0; x < w; x++) {
      const i = at(x, y)
      if (!odam(i) || !teri(px[i], px[i + 1], px[i + 2])) continue
      if (b < 0 || x - o > uzil) b = x
      o = x
      if (o - b > eng[1] - eng[0]) eng = [b, o]
    }
    return eng
  }
  const q = Array.from({ length: h - tepa }, (_, i) => boluk(tepa + i))
  const eni = (i: number) => q[i][1] - q[i][0] + 1
  const boshi = q.findIndex((_, i) => eni(i) > w * 0.06 && i + 4 < q.length && eni(i + 4) > w * 0.06)
  if (boshi < 0) return null
  // yuzning eng keng joyi: peshonadan boshlab, bo‘yin va qo‘lgacha bormaydigan oraliqda
  let eng = 0
  let oxiri = boshi
  for (let i = boshi; i < q.length && i - boshi < Math.max(12, eng * 1.25); i++) {
    if (eni(i) > eng) eng = eni(i)
    oxiri = i
  }
  if (eng < w * 0.08 || oxiri - boshi < eng * 0.6) return null
  const keng = q.slice(boshi, oxiri + 1).filter(([a, b]) => b - a + 1 > eng * 0.7)
  const markaz = median(keng.map(([a, b]) => (a + b) / 2))
  // oq ro‘mol oq fonda ko‘rinmaydi: tepasi peshonadan ham taxmin qilinadi
  const tepasi = Math.min(tepa, tepa + boshi - eng * 0.12)
  const iyak = Math.min(tepa + boshi + eng * 1.3, tepasi + eng * 1.6)
  let kh = (iyak - tepasi) / BOSH
  kh = Math.min(kh, h, (w * 4) / 3)
  const kw = kh * 0.75
  const x = Math.max(0, Math.min(w - kw, markaz - kw / 2))
  const y = Math.max(0, Math.min(h - kh, tepasi - kh * TEPA))
  // jigarrang soch teri deb olingan bo‘lishi mumkin: kadr o‘rtasida haqiqiy yuz bo‘lmasa, natija ishlatilmaydi
  let yuz = 0
  let jami = 0
  for (let b = Math.round(y + kh * 0.3); b < y + kh * 0.7; b++)
    for (let a = Math.round(x + kw * 0.3); a < x + kw * 0.7; a++) {
      const i = at(a, b)
      jami++
      if (teri(px[i], px[i + 1], px[i + 2]) && px[i] + px[i + 1] + px[i + 2] > 210) yuz++
    }
  if (yuz < jami * 0.45) return null
  // kadrdan pastda teri undan ko‘p bo‘lsa, topilgani yuz emas, boshning tepasi
  let ichida = 0
  let pastda = 0
  for (let b = Math.round(y); b < h; b++)
    for (let a = 0; a < w; a++) {
      const i = at(a, b)
      if (!teri(px[i], px[i + 1], px[i + 2]) || !odam(i)) continue
      if (b < y + kh) ichida++
      else pastda++
    }
  if (pastda > ichida) return null
  return { x: x / w, y: y / h, w: kw / w, h: kh / h }
}

/**
 * Suratning guvohnomaga tushadigan qismi: chetidagi chiziqlar kesiladi, yuz hamma guvohnomadagidek kattalikda va o‘rtada joylashadi.
 * Yuz topilmasa, o‘rtasidan 3×4 qirqiladi. `boyi` — asl suratning balandligi (piksel): juda mayda bo‘lak kattalashtirilmaydi.
 */
export function joylashtir(px: ArrayLike<number>, w: number, h: number, kanal: 3 | 4, boyi: number): Kadr {
  const c = chetKadri(px, w, h, kanal) ?? { x: 0, y: 0, w: 1, h: 1 }
  const [x0, y0, cw, ch] = [Math.round(c.x * w), Math.round(c.y * h), Math.floor(c.w * w), Math.floor(c.h * h)]
  const ich = new Uint8ClampedArray(cw * ch * kanal)
  for (let y = 0; y < ch; y++) for (let i = 0; i < cw * kanal; i++) ich[y * cw * kanal + i] = px[((y + y0) * w + x0) * kanal + i]
  const k = hujjatKadri(ich, cw, ch, kanal)
  const n = cw / ch / 0.75
  const orta: Kadr = n > 1 ? { x: (1 - 1 / n) / 2, y: 0, w: 1 / n, h: 1 } : { x: 0, y: (1 - n) / 2, w: 1, h: n }
  const q = k && ((k.h * ch) / h) * boyi >= 300 ? k : orta
  return { x: (x0 + q.x * cw) / w, y: (y0 + q.y * ch) / h, w: (q.w * cw) / w, h: (q.h * ch) / h }
}
