/**
 * Sayt va paneldagi hamma ro‘yxat qidiruvi uchun yagona qoida: so‘zlar tartibi, apostrof turi, katta-kichik harf,
 * yangi alifbo va kirill yozuvi farq qilmaydi, “x” va “h” bir xil hisoblanadi.
 */
const KIRILL: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', ъ: '’', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o‘', қ: 'q', ғ: 'g‘', ҳ: 'h',
}
const YANGI: Record<string, string> = { ö: 'o', ğ: 'g', ş: 'sh', ç: 'ch', x: 'h' }

/** Kirillda yozilgan so‘rovni lotinga o‘giradi (qidiruv uchun, imlo aniqligi shart emas) */
export const lotin = (s: string) => s.replace(/[\u0400-\u04FF]/g, (c) => KIRILL[c.toLowerCase()] ?? c)

export const tekis = (s: string) =>
  lotin(s)
    .toLocaleLowerCase('uz')
    .replace(/[öğşçx]/g, (c) => YANGI[c])
    .replace(/['‘’ʻʼ`´“”"«»]/g, '')
    .replace(/[\s.,()\u2010-\u2014-]/g, ' ')

const sozlar = (s: string) => tekis(s).split(' ').filter(Boolean)

/** So‘rovdagi har bir so‘z matnda bormi; bo‘sh so‘rovga hammasi mos */
export function mosmi(sorov: string, ...matn: (string | null | undefined)[]): boolean {
  const s = sozlar(sorov)
  if (!s.length) return true
  const m = sozlar(matn.filter(Boolean).join(' ')).join(' ')
  return s.every((x) => m.includes(x))
}

/** Tashkilot nomining qisqartmasi: TDYU, TATU, SamDU, O‘zMU (birinchi so‘zdan bir necha harf, qolganlaridan bittadan) */
export function qisqartma(sorov: string, nom: string): boolean {
  const q = sozlar(sorov)
  if (q.length !== 1 || q[0].length < 3) return false
  const w = sozlar(nom)
  const n = w.lastIndexOf('nomidagi')
  return [w.filter((x) => x !== 'nomidagi'), ...(n >= 0 ? [w.slice(n + 1)] : [])].some((l) => {
    const qolgan = l.slice(1).map((x) => x[0]).join('')
    return [1, 2, 3, 4, 5].some((k) => q[0].length >= k + 2 && (l[0] ?? '').length >= k && (l[0].slice(0, k) + qolgan).startsWith(q[0]))
  })
}
