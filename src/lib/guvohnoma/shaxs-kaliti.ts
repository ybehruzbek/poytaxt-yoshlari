import { tekis } from '../qidir'

type Shaxs = { lastName?: string | null; firstName?: string | null; birthDate?: string | null }
const kalit = (s: Shaxs) => [s.lastName, s.firstName].map((x) => tekis(x ?? '').replace(/ /g, '')).join('|')

/** Bir-ikki harf farqi (“Sardor” / “Sardorr”): tahrirlash masofasi 2 dan oshmaydi */
function yaqin(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 2) return false
  let q = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const y = [i]
    for (let j = 1; j <= b.length; j++) y[j] = Math.min(q[j] + 1, y[j - 1] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    q = y
  }
  return q[b.length] <= 2
}
/** O‘sha odam bo‘lishi mumkin: sanasi bir xil, ism-familiyasi o‘rin almashgan yoki bir-ikki harf bilan farq qiladi */
export const oxshashOdam = (a: Shaxs, b: Shaxs) => {
  if (!a.birthDate || a.birthDate !== b.birthDate) return false
  const [x, y] = [kalit(a), kalit(b)]
  return x === y.split('|').reverse().join('|') || (Math.min(x.length, y.length) > 8 && yaqin(x, y))
}

/** Bitta odammi: familiya, ism (imlo farqisiz) va tug‘ilgan sana. Otasining ismi har xil yozilishi yoki yozilmasligi mumkin, hisobga olinmaydi */
export const birOdam = (a: Shaxs, b: Shaxs) => !!a.birthDate && a.birthDate === b.birthDate && kalit(a) === kalit(b) && kalit(a).length > 3
