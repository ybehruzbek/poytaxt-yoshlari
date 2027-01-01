export const IZ_ENI = 24
export const IZ_BOYI = 32
export const BIR_XIL = 4

/**
 * Tez saralash uchun qisqa iz: surat 15 bo‘lakka bo‘linadi, har bo‘lakning yig‘indisi (9 ta siljishdagi eng kichigi va kattasi) saqlanadi.
 * Ikki surat farqi bo‘lak yig‘indilari farqidan kam bo‘lishi mumkin emas, shuning uchun bu saralash bir xil suratni hech qachon tushirib qoldirmaydi.
 */
const [BE, BB] = [22, 6] // ichki qism 22×30: 5 qator, har biri 3 bo‘lak (8+7+7)
const USTUN = [1, 9, 16, 23]
const BOLAKLAR = 15
export type Qisqa = Uint16Array
export function qisqaIz(a: Uint8Array): Qisqa | null {
  if (a.length !== IZ_ENI * IZ_BOYI || BE !== IZ_ENI - 2) return null
  const r = new Uint16Array(BOLAKLAR * 3)
  for (let b = 0; b < BOLAKLAR; b++) {
    const [y0, u] = [1 + Math.floor(b / 3) * BB, b % 3]
    let [kichik, katta] = [65535, 0]
    for (let sy = -1; sy <= 1; sy++)
      for (let sx = -1; sx <= 1; sx++) {
        let s = 0
        for (let y = y0; y < y0 + BB; y++) for (let x = USTUN[u]; x < USTUN[u + 1]; x++) s += a[(y + sy) * IZ_ENI + x + sx]
        if (!sy && !sx) r[b * 3] = s
        if (s < kichik) kichik = s
        if (s > katta) katta = s
      }
    r[b * 3 + 1] = kichik
    r[b * 3 + 2] = katta
  }
  return r
}
/** `a` — yangi surat, `b` — saqlangani (`izFarqi(b, a)` dagidek siljish yangisida). false — farqi aniq chegaradan katta */
export function yaqinMi(b: Qisqa, a: Qisqa, chegara = BIR_XIL): boolean {
  const yetar = chegara * (IZ_ENI - 2) * (IZ_BOYI - 2)
  let s = 0
  for (let i = 0; i < BOLAKLAR * 3; i += 3) {
    const x = b[i]
    s += x < a[i + 1] ? a[i + 1] - x : x > a[i + 2] ? x - a[i + 2] : 0
    if (s > yetar) return false
  }
  return true
}

/** Ikki izning o‘rtacha tus farqi (0–255). Qirqish bir oz siljigan bo‘lishi mumkin: bir katakkacha surib, eng kichigi olinadi.
 * `chegara` — bundan katta farqning aniq qiymati kerak emas: hisob erta to‘xtaydi va ming barobar ko‘p surat ham tez taqqoslanadi */
export function izFarqi(a: Uint8Array, b: Uint8Array, chegara = 255): number {
  const n = IZ_ENI * IZ_BOYI
  if (a.length !== n || b.length !== n) return 255
  const soni = (IZ_ENI - 2) * (IZ_BOYI - 2)
  let eng = 255
  for (let sy = -1; sy <= 1; sy++)
    for (let sx = -1; sx <= 1; sx++) {
      let s = 0
      const yetar = Math.min(eng, chegara) * soni
      for (let y = 1; y < IZ_BOYI - 1 && s <= yetar; y++) for (let x = 1; x < IZ_ENI - 1; x++) s += Math.abs(a[y * IZ_ENI + x] - b[(y + sy) * IZ_ENI + x + sx])
      eng = Math.min(eng, s / soni)
    }
  return eng
}
