import { fakultetNomi } from './kengash-nomi'

/**
 * Fakultet nomini tayyor ro‘yxat bilan solishtirish. Bitta harf xato yozilsa, koordinator saytda alohida fakultetga tushib qolardi.
 * Raqamlar aynan bir xil bo‘lishi shart: “Ingliz tili 1-fakulteti” va “Ingliz tili 3-fakulteti” — ikki xil fakultet.
 */
export const nomKaliti = (s: string) => s.toLocaleLowerCase('uz').replace(/[^\p{L}\p{N}]/gu, '').replace(/fakulteti?$/, '')
const raqamlar = (s: string) => s.replace(/\D/g, '')

function masofa(a: string, b: string): number {
  let q = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const y = [i]
    for (let j = 1; j <= b.length; j++) y[j] = Math.min(q[j] + 1, y[j - 1] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    q = y
  }
  return q[b.length]
}

/** `aniq` — ro‘yxatdagi o‘sha nom (yozilishi ro‘yxatdagidek qilinadi), `oxshash` — imlosi yaqin nom: odamdan so‘raladi */
export function nomMos(s: string, royxat: readonly string[]): { aniq?: string; oxshash?: string } {
  const k = nomKaliti(s)
  if (!k || s.length > 200) return {}
  const aniq = royxat.find((x) => nomKaliti(x) === k)
  if (aniq) return { aniq }
  const eng = royxat
    .map((x) => ({ x, n: nomKaliti(x) }))
    .filter((x) => raqamlar(x.n) === raqamlar(k) && Math.abs(x.n.length - k.length) <= 3)
    .map((x) => ({ x: x.x, m: masofa(x.n, k), chek: Math.min(3, Math.max(1, Math.floor(k.length / 7))) }))
    .filter((x) => x.m <= x.chek)
    .sort((a, b) => a.m - b.m)[0]
  return eng ? { oxshash: eng.x } : {}
}

export const oxshashMatni = (x: string) => `Ro‘yxatda shunga o‘xshash nom bor: “${x}”. Shu fakultet bo‘lsa, uni ro‘yxatdan tanlang.`
/** Yozilgan nomning yakuniy shakli yoki so‘rash kerak bo‘lgan o‘xshashi. `tasdiq` — odam bu boshqa fakultet ekanini tasdiqlagan */
export function fakultetAniqla(s: string, royxat: readonly string[], tasdiq = false): { nom: string } | { oxshash: string } {
  const nom = fakultetNomi(s)
  const m = nomMos(nom, royxat)
  return m.aniq ? { nom: m.aniq } : m.oxshash && !tasdiq ? { oxshash: m.oxshash } : { nom }
}
