import { ishlar, tarkib, UCHRASHISH } from './tur'

/**
 * Tuzilmaning faollik bahosi, 0–100. Rahbar yozgan sonning o‘ziga ishonilmaydi: yaqinda qilingan ish, uning dalil havolasi va yoshlar
 * yetakchisining xulosasi ko‘proq ball beradi. Baho faqat Kengashga ko‘rinadi, qarorni odam qabul qiladi.
 */
export type Omil = { t: string; ball: number; eng: number; izoh: string }
export type Faollik = { ball: number; daraja: keyof typeof DARAJA; omillar: Omil[] }
export const DARAJA = {
  faol: { t: 'Faol ishlayapti', tone: 'green' },
  orta: { t: 'O‘rtacha', tone: 'blue' },
  sust: { t: 'Sust', tone: 'yellow' },
  nomiga: { t: 'Nomiga ochilgan bo‘lishi mumkin', tone: 'pink' },
  malumotsiz: { t: 'Baholash uchun ma’lumot yo‘q', tone: 'brown' },
  yangi: { t: 'Yangi, hali baholash erta', tone: 'brown' },
} as const

type T = { works?: unknown; size?: number | null; often?: string | null; founded?: number | null; scope?: string | null; leaderView?: string | null; team?: unknown; /** tasdiqlangan yangiliklar sanasi: surati bilan chiqqani uchun dalilli ish hisoblanadi */ news?: string[] }
const pog = (n: number, l: [number, number][]) => l.find(([dan]) => n >= dan)?.[1] ?? 0
const oylar = (oy: string, bugun: string) => (Number(bugun.slice(0, 4)) - Number(oy.slice(0, 4))) * 12 + Number(bugun.slice(5, 7)) - Number(oy.slice(5, 7))

export function faollik(o: T, bugun: string): Faollik {
  const l = [...ishlar(o.works), ...(o.news ?? []).map((d) => ({ t: '', oy: d.slice(0, 7), soni: 0, link: 'sahifa' }))].filter((x) => /^\d{4}-\d\d$/.test(x.oy) && oylar(x.oy, bugun) >= 0)
  const yaqin = l.length ? Math.min(...l.map((x) => oylar(x.oy, bugun))) : 99
  const yilda = l.filter((x) => oylar(x.oy, bugun) <= 12)
  const dalil = yilda.filter((x) => x.link).length
  const qatnashgan = Math.max(0, ...yilda.map((x) => x.soni))
  const omillar: Omil[] = [
    { t: 'Oxirgi ishi', ball: yaqin <= 3 ? 30 : yaqin <= 6 ? 20 : yaqin <= 12 ? 10 : 0, eng: 30, izoh: yaqin === 99 ? 'Ish ko‘rsatilmagan' : yaqin === 0 ? 'Shu oyda' : `${yaqin} oy oldin` },
    { t: 'Bir yildagi ishlari', ball: pog(yilda.length, [[3, 10], [2, 6], [1, 3]]), eng: 10, izoh: `${yilda.length} ta` },
    { t: 'Dalil havolalari', ball: pog(dalil, [[2, 20], [1, 10]]), eng: 20, izoh: `${dalil} ta` },
    { t: 'Eng ko‘p qatnashchi', ball: pog(qatnashgan, [[50, 10], [20, 6], [10, 3]]), eng: 10, izoh: `${qatnashgan} nafar` },
    { t: 'Faol a’zolari', ball: pog(o.size ?? 0, [[30, 5], [15, 3], [7, 2]]), eng: 5, izoh: `${o.size ?? 0} nafar (rahbar aytgan)` },
    { t: 'Boshqaruv tarkibi', ball: pog(tarkib(o.team).length, [[3, 5], [1, 3]]), eng: 5, izoh: `rahbardan tashqari ${tarkib(o.team).length} kishi` },
    { t: 'Yig‘ilishi', ball: [5, 4, 3, 1][UCHRASHISH.indexOf(o.often as never)] ?? 0, eng: 5, izoh: o.often ?? 'Aytilmagan' },
  ]
  // yetakchi yo‘q joyda uning xulosasi hisobga olinmaydi, qolgan omillar 100 ga keltiriladi
  const x = o.leaderView
  if (x && x !== 'bilmayman') omillar.push({ t: 'Yoshlar yetakchisi xulosasi', ball: x === 'doimiy' ? 15 : x === 'bazan' ? 7 : 0, eng: 15, izoh: x === 'doimiy' ? 'Doimiy ishlaydi' : x === 'bazan' ? 'Ba’zan faoliyat yuritadi' : 'Faqat qog‘ozda bor' })
  const jami = Math.round((omillar.reduce((s, q) => s + q.ball, 0) * 100) / omillar.reduce((s, q) => s + q.eng, 0))
  const ball = x === 'qogozda' ? Math.min(jami, 15) : jami
  const yangi = Number(o.founded) === Number(bugun.slice(0, 4)) && ball < 40 && x !== 'qogozda'
  return { ball, omillar, daraja: yangi ? 'yangi' : !ishlar(o.works).length && !o.news?.length && x !== 'qogozda' ? 'malumotsiz' : ball >= 70 ? 'faol' : ball >= 40 ? 'orta' : ball >= 20 ? 'sust' : 'nomiga' }
}
