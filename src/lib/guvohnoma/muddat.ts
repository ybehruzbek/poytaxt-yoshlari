/** Sanalar “YYYY-MM-DD” ko‘rinishidagi satr: vaqt mintaqasi sababli kun siljib ketmaydi */
const RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Toshkent vaqti bo‘yicha bugungi sana */
export const bugunSana = (now = new Date()) => new Date(now.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10)

/** Kalendarda haqiqatan bor sanami (31-fevral emas) */
export function sanaTogri(s: string): boolean {
  const m = RE.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.toISOString().slice(0, 10) === s
}

/** To‘liq yosh */
export function yosh(tugilgan: string, bugun: string): number {
  const farq = Number(bugun.slice(0, 4)) - Number(tugilgan.slice(0, 4))
  return bugun.slice(5) < tugilgan.slice(5) ? farq - 1 : farq
}

/** A’zolik yoshi (Ustavning 4.2-bandi): 14 yoshdan 30 yoshgacha. Yosh to‘g‘ri kelmasa — sababi, to‘g‘ri kelsa — null */
export function yoshXatosi(tugilgan: string, bugun: string): string | null {
  const y = yosh(tugilgan, bugun)
  if (y < 14) {
    const [yil, o, k] = tugilgan.split('-').map(Number)
    const boshi = new Date(Date.UTC(yil + 14, o - 1, k)).toISOString()
    return `Siz hali 14 yoshga to‘lmagansiz, shu sababli a’zolik guvohnomasi berilmaydi. Ustavning 4.2-bandiga muvofiq, ${nuqtali(boshi)} sanasidan boshlab ariza yuborishingiz mumkin.`
  }
  return y > 30 ? 'Siz 30 yoshdan oshgansiz, shu sababli a’zolik guvohnomasi berilmaydi (Ustavning 4.2-bandi).' : null
}

/** Ustavning 4.2 va 4.6-bandlari: a’zolik 30 yoshdan oshguncha — 31 yoshga to‘lishdan bir kun oldin tugaydi */
export function amalQilishMuddati(tugilgan: string): string {
  const [y, o, k] = tugilgan.split('-').map(Number)
  return new Date(Date.UTC(y + 31, o - 1, k) - 86400000).toISOString().slice(0, 10)
}

/** Ustavga ko‘ra boshlang‘ich tashkilot yetakchisi 2,5 yil muddatga saylanadi: sanadan 30 oy o‘tib, bir kun oldin tugaydi */
export function vakolatOxiri(sana: string): string {
  const [y, o, k] = sana.split('-').map(Number)
  const oxirgiKun = new Date(Date.UTC(y, o - 1 + 31, 0)).getUTCDate() // 31-avgust + 30 oy → 28-fevral
  return new Date(Date.UTC(y, o - 1 + 30, Math.min(k, oxirgiKun)) - 86400000).toISOString().slice(0, 10)
}

/** 2006-03-15 → 15.03.2006 */
export const nuqtali = (s: string | null | undefined) => (s && RE.test(s.slice(0, 10)) ? s.slice(0, 10).split('-').reverse().join('.') : '')
