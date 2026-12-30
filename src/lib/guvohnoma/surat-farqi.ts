export const IZ_ENI = 24
export const IZ_BOYI = 32
export const BIR_XIL = 4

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
