/**
 * Boshlang‘ich tashkilotlar reytingi: sof hisob, baza va tarmoqsiz. Metodika konsepsiyaning 8-bo‘limida.
 * Material davrga BIRINCHI YUBORILGAN sanasi bo‘yicha kiradi: matbuot xizmati kechiksa, tashkilot zarar ko‘rmaydi.
 */
export const DAVRLAR = [
  { v: 'hafta', t: 'Hafta', izoh: 'Dastlabki natija' },
  { v: 'oy', t: 'Oy', izoh: 'Rasmiy' },
  { v: 'chorak', t: 'Chorak', izoh: 'Rasmiy' },
  { v: 'yil', t: 'Yil', izoh: 'Yakuniy' },
] as const
export type DavrTuri = (typeof DAVRLAR)[number]['v']
export const isDavr = (x: unknown): x is DavrTuri => DAVRLAR.some((d) => d.v === x)

export const KORSATKICH = [
  { k: 'sifat', t: 'Sifat va dolzarblik', vazn: 35, d: 'Muharrir bahosining o‘rtachasi', maslahat: 'Matnda natija va raqamlarni ko‘rsating, tiniq rasm va aniq izoh qo‘ying.' },
  { k: 'tasdiq', t: 'Tasdiqlanish', vazn: 20, d: 'Yakuniy qaror olgan materiallardan e’lon qilingani', maslahat: 'Yuborishdan oldin tekshiruv ro‘yxatini to‘liq bajaring.' },
  { k: 'muntazam', t: 'Muntazamlik', vazn: 20, d: 'Material berilgan haftalar ulushi', maslahat: 'Har haftada kamida bitta material yuboring.' },
  { k: 'hajm', t: 'Hajm', vazn: 10, d: 'E’lon qilingan materiallar soni, me’yordan ortig‘i ball bermaydi', maslahat: 'E’lon qilingan materiallar sonini asta oshiring.' },
  { k: 'korish', t: 'Ko‘rishlar', vazn: 10, d: 'Bir materialga o‘rtacha ko‘rish, guruhdagi o‘rni bo‘yicha', maslahat: 'Material havolasini talabalar guruhlariga ulashing.' },
  { k: 'faollik', t: 'Auditoriya faolligi', vazn: 5, d: 'Bir materialga to‘g‘ri keladigan baho va reaksiyalar, guruhdagi o‘rni bo‘yicha', maslahat: 'O‘quvchilarni material ostida fikr bildirishga taklif qiling.' },
] as const
export type Korsatkich = (typeof KORSATKICH)[number]['k']
export type Qismlar = Record<Korsatkich, number>

const KUN = 86_400_000
const TZ = 5 * 3_600_000
const p2 = (n: number) => String(n).padStart(2, '0')
const OYLAR = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
export type Davr = { tur: DavrTuri; kalit: string; nom: string; bosh: number; oxir: number }

const oraliq = (tur: DavrTuri, kalit: string, nom: string, bosh: number, oxir: number): Davr => ({ tur, kalit, nom, bosh: bosh - TZ, oxir: oxir - TZ })
/** Berilgan payt tushadigan davr (Toshkent vaqti) */
export function davrOl(tur: DavrTuri, t: number): Davr {
  const d = new Date(t + TZ)
  const [y, m] = [d.getUTCFullYear(), d.getUTCMonth()]
  if (tur === 'hafta') {
    const kun = Date.UTC(y, m, d.getUTCDate())
    const dush = kun - ((d.getUTCDay() + 6) % 7) * KUN
    const b = new Date(dush)
    const o = new Date(dush + 6 * KUN)
    const sana = (x: Date) => `${x.getUTCDate()}-${OYLAR[x.getUTCMonth()].toLowerCase()}`
    return oraliq(tur, `h${b.toISOString().slice(0, 10)}`, `${sana(b)} – ${sana(o)}, ${o.getUTCFullYear()}-yil`, dush, dush + 7 * KUN)
  }
  if (tur === 'oy') return oraliq(tur, `${y}-${p2(m + 1)}`, `${OYLAR[m]}, ${y}-yil`, Date.UTC(y, m, 1), Date.UTC(y, m + 1, 1))
  if (tur === 'chorak') {
    const c = Math.floor(m / 3)
    return oraliq(tur, `${y}-ch${c + 1}`, `${y}-yil, ${c + 1}-chorak`, Date.UTC(y, c * 3, 1), Date.UTC(y, c * 3 + 3, 1))
  }
  return oraliq(tur, String(y), `${y}-yil`, Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1))
}
export const oldingi = (d: Davr) => davrOl(d.tur, d.bosh - 1)
export const keyingi = (d: Davr) => davrOl(d.tur, d.oxir)
/** “2026-12”, “2026-ch4”, “2026”, “h2026-12-28” → davr */
export function davrKaliti(k: string): Davr | null {
  const x = /^h(\d{4}-\d{2}-\d{2})$/.exec(k) ? { tur: 'hafta' as const, t: Date.parse(`${k.slice(1)}T00:00:00Z`) } : /^\d{4}-\d{2}$/.test(k) ? { tur: 'oy' as const, t: Date.parse(`${k}-01T00:00:00Z`) } : /^\d{4}-ch[1-4]$/.test(k) ? { tur: 'chorak' as const, t: Date.UTC(Number(k.slice(0, 4)), (Number(k.at(-1)) - 1) * 3, 1) } : /^\d{4}$/.test(k) ? { tur: 'yil' as const, t: Date.UTC(Number(k), 0, 1) } : null
  if (!x || Number.isNaN(x.t)) return null
  const d = davrOl(x.tur, x.t - TZ)
  return d.kalit === k ? d : null
}

/** Me’yor va o‘rin berish uchun eng kam material: haftalik natija dastlabki, shuning uchun bitta yetadi */
const MEYOR: Record<DavrTuri, number> = { hafta: 3, oy: 12, chorak: 36, yil: 144 }
export const ENG_KAM: Record<DavrTuri, number> = { hafta: 1, oy: 3, chorak: 6, yil: 12 }

export type Yozuv = { place: string; holat: string; sifat: number | null; yuborildi: number; qaytarilgan: number; korish: number; faollik: number }
export type Tashkilot = { place: string; guruh: string }
export type Natija = { place: string; guruh: string; orin: number | null; ball: number | null; qism: Qismlar | null; yuborilgan: number; elon: number; rad: number; qaytarilgan: number; kutmoqda: number; korish: number; ovoz: number; sifat: number | null; oxirgi: number | null }

/** Guruhdagi o‘rni, 0–1: o‘zidan pastdagilar ulushi, tenglar yarim hisoblanadi */
function foiz(l: number[], x: number): number {
  if (l.length < 2) return 0.5
  return (l.filter((y) => y < x).length + (l.filter((y) => y === x).length - 1) / 2) / (l.length - 1)
}
const yax = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n
export const ballOl = (q: Qismlar) => yax(KORSATKICH.reduce((a, { k, vazn }) => a + q[k] * vazn, 0))

export function hisobla(davr: Davr, tashkilotlar: Tashkilot[], yozuvlar: Yozuv[], hozir: number): Natija[] {
  const ichida = yozuvlar.filter((y) => y.yuborildi >= davr.bosh && y.yuborildi < davr.oxir)
  // hafta davrga dushanbasi bo‘yicha emas, davr boshidan 7 kunlab sanaladi: oy o‘rtasidagi hafta ikki marta kirmaydi
  const tugash = Math.min(davr.oxir, Math.max(hozir, davr.bosh + 1))
  // tugamagan davrda faqat to‘liq o‘tgan haftalar talab qilinadi; tugaganida 3 kunlik qoldiq hafta hisoblanmaydi
  const soni = (tugash - davr.bosh) / (7 * KUN)
  const haftalar = Math.max(1, hozir < davr.oxir ? Math.floor(soni) : Math.round(soni))
  const xom = tashkilotlar.map((t) => {
    const l = ichida.filter((y) => y.place === t.place)
    const e = l.filter((y) => y.holat === 'elon')
    // saytdan olingani ham tasdiqlangan edi: keyin olinishi tashkilotni jazolamaydi, lekin hajm va ko‘rishga kirmaydi
    const tasdiqlangan = l.filter((y) => ['elon', 'olindi', 'rejada'].includes(y.holat)).length
    const rad = l.filter((y) => y.holat === 'rad').length
    const baholar = l.flatMap((y) => (y.sifat !== null && ['elon', 'olindi', 'rejada'].includes(y.holat) ? [y.sifat] : []))
    const korish = e.reduce((a, y) => a + y.korish, 0)
    const ovoz = e.reduce((a, y) => a + y.faollik, 0)
    return {
      ...t,
      yuborilgan: l.length,
      elon: e.length,
      rad,
      tasdiqlangan,
      qaytarilgan: l.filter((y) => y.qaytarilgan > 0).length,
      kutmoqda: l.filter((y) => ['navbatda', 'korilmoqda', 'qaytarildi', 'rejada'].includes(y.holat)).length,
      korish,
      ovoz,
      sifat: baholar.length ? yax(baholar.reduce((a, b) => a + b, 0) / baholar.length) : null,
      hafta: new Set(l.filter((y) => y.holat !== 'rad').map((y) => Math.floor((y.yuborildi - davr.bosh) / (7 * KUN)))).size,
      oxirgi: l.length ? Math.max(...l.map((y) => y.yuborildi)) : null,
      ok: tasdiqlangan + rad >= ENG_KAM[davr.tur] && tasdiqlangan > 0 && baholar.length > 0,
      ork: e.length ? korish / e.length : 0,
      orf: e.length ? ovoz / e.length : 0,
    }
  })
  const natija: Natija[] = xom.map((x) => {
    const g = xom.filter((y) => y.guruh === x.guruh && y.ok)
    const qism: Qismlar | null = x.ok
      ? {
          sifat: yax((x.sifat ?? 0) / 100, 3),
          tasdiq: yax((x.tasdiqlangan + 3.5) / (x.tasdiqlangan + x.rad + 5), 3),
          muntazam: yax(Math.min(1, x.hafta / haftalar), 3),
          hajm: yax(Math.min(1, Math.log(1 + x.elon) / Math.log(1 + MEYOR[davr.tur])), 3),
          korish: yax(foiz(g.map((y) => y.ork), x.ork), 3),
          faollik: yax(foiz(g.map((y) => y.orf), x.orf), 3),
        }
      : null
    return { place: x.place, guruh: x.guruh, orin: null, ball: qism && ballOl(qism), qism, yuborilgan: x.yuborilgan, elon: x.elon, rad: x.rad, qaytarilgan: x.qaytarilgan, kutmoqda: x.kutmoqda, korish: x.korish, ovoz: x.ovoz, sifat: x.sifat, oxirgi: x.oxirgi }
  })
  return orinla(natija)
}

/** O‘rinlar guruh ichida; ball teng bo‘lsa — bir xil o‘rin */
export function orinla(l: Natija[]): Natija[] {
  return l
    .map((x) => ({ ...x, orin: x.ball === null ? null : 1 + l.filter((y) => y.guruh === x.guruh && y.ball !== null && y.ball > x.ball!).length }))
    .sort((a, b) => a.guruh.localeCompare(b.guruh, 'uz') || (a.orin ?? 1e6) - (b.orin ?? 1e6) || b.yuborilgan - a.yuborilgan || a.place.localeCompare(b.place, 'uz'))
}

/** Eng ko‘p ball yo‘qotilgan ko‘rsatkichlar: birinchi navbatda nimani yaxshilash kerak */
export const yoqotish = (q: Qismlar) => KORSATKICH.map((k) => ({ ...k, yoqoldi: yax((1 - q[k.k]) * k.vazn) })).sort((a, b) => b.yoqoldi - a.yoqoldi)

export const GURUHLAR = [
  { t: 'Yirik OTTlar', dan: 10_000 },
  { t: 'O‘rta OTTlar', dan: 3_000 },
  { t: 'Kichik OTTlar', dan: 1 },
] as const
export const GURUHSIZ = 'Talabalar soni kiritilmagan'
export const guruhi = (talabalar?: number | null) => (talabalar && talabalar > 0 ? GURUHLAR.find((g) => talabalar >= g.dan)!.t : GURUHSIZ)

/** Qayta baholash uchun tanlov: materiallarning 10 foizi (kamida bittasi). Tanlov raqamga bog‘liq, uni hech kim oldindan boshqara olmaydi */
export function tanla<T extends { id: number }>(l: T[]): T[] {
  const h = (id: number) => Math.imul(id ^ 0x5bd1e995, 0x9e3779b1) >>> 0
  return [...l].sort((a, b) => h(a.id) - h(b.id)).slice(0, l.length ? Math.max(1, Math.round(l.length / 10)) : 0)
}
