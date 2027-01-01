/** Sanalar “YYYY-MM-DD” ko‘rinishidagi satr: vaqt mintaqasi sababli kun siljib ketmaydi */
const RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Toshkent vaqti bo‘yicha bugungi sana */
export const bugunSana = (now = new Date()) => new Date(now.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10)

/** Muddati shu kungacha tugaydigan guvohnomani yangi muddatga almashtirish mumkin: 30 kun qolganda ochiladi */
export const uzaytirishKuni = () => bugunSana(new Date(Date.now() + 30 * 86_400_000))

/** Toshkent vaqti bo‘yicha joriy yil. Har safar hisoblanadi: server qayta ishga tushmasa ham, yil almashganda eskirib qolmaydi */
export const buYil = () => Number(bugunSana().slice(0, 4))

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

export const YOSHI_OSHGAN =
  '30 yoshdan oshganlarga a’zolik guvohnomasi faqat saylanadigan organga saylangan bo‘lsa beriladi (Ustavning 4.2 va 4.3-bandlari). Yoshlar yetakchisi yoki koordinator bo‘lsangiz, avval shu faoliyat guvohnomasini oling va arizani o‘sha Telegram hisobingiz bilan yuboring.'

/** A’zolik yoshi (Ustavning 4.2-bandi): 14 yoshdan 30 yoshgacha. Saylanadigan organga saylanganlarga yuqori chegara yo‘q (4.3-band). Yosh to‘g‘ri kelmasa — sababi, to‘g‘ri kelsa — null */
export function yoshXatosi(tugilgan: string, bugun: string, saylangan = false): string | null {
  const y = yosh(tugilgan, bugun)
  if (y < 14) {
    const [yil, o, k] = tugilgan.split('-').map(Number)
    const boshi = new Date(Date.UTC(yil + 14, o - 1, k)).toISOString()
    return `Siz hali 14 yoshga to‘lmagansiz, shu sababli a’zolik guvohnomasi berilmaydi. Ustavning 4.2-bandiga muvofiq, ${nuqtali(boshi)} sanasidan boshlab ariza yuborishingiz mumkin.`
  }
  return y > 30 && !saylangan ? YOSHI_OSHGAN : null
}

/** Ustavning 4.2 va 4.6-bandlari: a’zolik 30 yoshdan oshguncha — 31 yoshga to‘lishdan bir kun oldin tugaydi. `saylangan` — yetakchi yoki koordinator vakolatining oxiri: undan oldin tugamaydi (4.3-band) */
export function amalQilishMuddati(tugilgan: string, saylangan: string | null = null): string {
  const [y, o, k] = tugilgan.split('-').map(Number)
  const oxiri = new Date(Date.UTC(y + 31, o - 1, k) - 86400000).toISOString().slice(0, 10)
  return saylangan && saylangan > oxiri ? saylangan : oxiri
}

/** Ustavga ko‘ra boshlang‘ich tashkilot yetakchisi 2,5 yil muddatga saylanadi: sanadan 30 oy o‘tib, bir kun oldin tugaydi */
export function vakolatOxiri(sana: string, davr = 1): string {
  const [y, o, k] = sana.split('-').map(Number)
  const oxirgiKun = new Date(Date.UTC(y, o + 30 * davr, 0)).getUTCDate() // 31-avgust + 30 oy → 28-fevral
  return new Date(Date.UTC(y, o - 1 + 30 * davr, Math.min(k, oxirgiKun)) - 86400000).toISOString().slice(0, 10)
}

/** Koordinator bir muddatga belgilanadi; yetakchi esa qayta saylanadi, uning avvalgi muddatlari ham hisobga olinadi */
const BIR_MUDDAT = ['fakultet', 'yonalish', 'fakyonalish']

/**
 * Guvohnomaning amal qilish muddati. Yetakchi birinchi marta saylangan sanasini ko‘rsatadi (chegara yo‘q, 2026-12-30 qarori):
 * avvalgi 2,5 yillik muddatlar o‘tgan bo‘lsa, joriy muddatning oxiri olinadi. Koordinatorda faqat birinchi muddat.
 */
export function rahbarMuddati(post: string, sana: string, bugun = bugunSana()): string {
  if (BIR_MUDDAT.includes(post) || !sanaTogri(sana) || sana < ENG_ESKI) return vakolatOxiri(sana)
  let davr = 1
  while (vakolatOxiri(sana, davr) <= bugun) davr++
  return vakolatOxiri(sana, davr)
}
const ENG_ESKI = '2000-01-01'

/** Saylangan sana to‘g‘rimi: xato matni yoki null */
export function saylanganXatosi(post: string, sana: string, bugun = bugunSana()): string | null {
  if (!sanaTogri(sana) || sana < ENG_ESKI) return 'Saylangan sanani to‘g‘ri kiriting.'
  if (sana > bugun) return 'Sana bugungi kundan keyin bo‘lishi mumkin emas.'
  const oxiri = rahbarMuddati(post, sana, bugun)
  return oxiri <= bugun ? `Bu sana bilan guvohnoma muddati o‘tgan bo‘ladi: ${nuqtali(oxiri)}. Koordinator 2,5 yil muddatga belgilanadi.` : null
}

/** 2006-03-15 → 15.03.2006 */
export const nuqtali = (s: string | null | undefined) => (s && RE.test(s.slice(0, 10)) ? s.slice(0, 10).split('-').reverse().join('.') : '')
