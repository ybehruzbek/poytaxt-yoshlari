/**
 * Surat hujjat talabiga mosmi: fon oq va bir xil, odam kadr o‘rtasida va yetarlicha yirik. Brauzerda (tanlanishi bilan)
 * va serverda (qat’iy) bitta hisob ishlaydi. Kirish — 3×4 ga qirqilgan suratning 90×120 nusxasi.
 * Yuz tanib olinmaydi: qora ko‘zoynak yoki kiyim kabi holatlarni xodim panelda ko‘radi.
 */
export const TALAB_ENI = 90
export const TALAB_BOYI = 120
const W = TALAB_ENI
const H = TALAB_BOYI

export type SuratOlchovi = { yorug: number; birXil: number; ten: number; tepa: number; eni: number; markaz: number }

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
  return {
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
  return { x: x / w, y: y / h, w: kw / w, h: kh / h }
}
