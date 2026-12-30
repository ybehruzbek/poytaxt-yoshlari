/** Xodimlar guruhi (Telegram): bo‘limlar va xabar matnlari. Bu faylda baza va maxfiy narsa yo‘q — brauzer ham ishlatadi. */
export const BOLIMLAR = [
  { k: 'murojaat', t: '📥 Murojaatlar', rang: 7322096, d: 'Saytdan kelgan murojaatlar' },
  { k: 'azolik', t: '🪪 A’zolik', rang: 9367192, d: 'Yangi a’zolar va tekshirish kerak bo‘lgan arizalar' },
  { k: 'yetakchi', t: '🚩 Yetakchi va koordinatorlar', rang: 16766590, d: 'Guvohnoma arizalari va yetakchilarning javoblari' },
  { k: 'material', t: '📰 Tashkilot materiallari', rang: 7322096, d: 'Tekshiruvni kutayotgan va muddati o‘tgan materiallar' },
  { k: 'bosqich', t: '⭐ A’zolik bosqichi', rang: 13338331, d: 'Bosqichini oshirish uchun arizalar' },
  { k: 'volontyor', t: '🤝 Volontyorlik', rang: 16749490, d: 'Volontyorlikka arizalar' },
  { k: 'suhbat', t: '💬 Telegram suhbatlari', rang: 7322096, d: 'Botga yozganlar: javob kutayotgan suhbatlar' },
  { k: 'hisobot', t: '📊 Hisobotlar', rang: 16478047, d: 'Kunlik (20:00) va haftalik (dushanba, 9:00) hisobot' },
  { k: 'tizim', t: '🖥 Tizim', rang: 9367192, d: 'Sayt yangilangani, xatolar, matndagi xato xabarlari' },
] as const
export type Bolim = (typeof BOLIMLAR)[number]['k']
export const isBolim = (v: unknown): v is Bolim => BOLIMLAR.some((b) => b.k === v)

/** `qaror` — Kengash qarori yoki javobi kerak bo‘lgan yozuv: botdagi ish stolining qaysi bo‘limida ko‘riladi */
export type Xabar = { bolim: Bolim; kalit: string; sarlavha: string; qatorlar: string[]; yol: string; qaror?: 'yet' | 'tah' | 'bos' | 'vol' | 'mur' | 'suh' }
export type Yuborish = { bolim: Bolim; kalitlar: string[]; matn: string; yol: string; tugma: string }

export const xavfsiz = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] as string)
/** Ism va joy nomi odam yozgan matn: bitta qatorga keladi, havola va @ismlar bosiladigan bo‘lib qolmaydi */
const toza = (s: string, n = 120) => xavfsiz([...s.replace(/[\p{Cs}\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('')).replace(/(?<=\S)[.。．｡](?=\S)|@|:(?=\/\/)/gu, (c) => `${c}\u2060`)

/** Guruhda har daqiqada ko‘pi bilan shuncha alohida xabar: ortig‘i bitta ro‘yxatga yig‘iladi */
const ALOHIDA = 3
export function xabarlarniYig(l: Xabar[]): Yuborish[] {
  const r: Yuborish[] = []
  for (const { k, t } of BOLIMLAR) {
    const x = l.filter((y) => y.bolim === k)
    if (x.length <= ALOHIDA) {
      for (const y of x) r.push({ bolim: k, kalitlar: [y.kalit], yol: y.yol, tugma: 'Panelda ochish', matn: [`<b>${xavfsiz(y.sarlavha)}</b>`, ...y.qatorlar.filter(Boolean).map((q) => toza(q))].join('\n') })
      continue
    }
    const kor = x.slice(0, 15)
    r.push({
      bolim: k,
      kalitlar: x.map((y) => y.kalit),
      yol: x[0].yol.replace(/[?&]id=\d+$/, ''),
      tugma: 'Hammasini ochish',
      matn: [`<b>${t}: ${x.length} ta yangi</b>`, ...kor.map((y) => `• ${toza(y.qatorlar.filter(Boolean).slice(0, 2).join(', '), 90)}`), ...(x.length > kor.length ? [`va yana ${x.length - kor.length} ta`] : [])].join('\n'),
    })
  }
  return r
}

const NB = '\u00a0'
export const son = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB)
const farq = (a: number, b: number) => (a === b ? '' : ` (${a > b ? '+' : '−'}${son(Math.abs(a - b))})`)

export type Hisob = { tashrif?: { tashrif: number; koris: number }; oldingi?: { tashrif: number; koris: number }; yangi: Record<'murojaat' | 'azolik' | 'yetakchi' | 'bosqich' | 'volontyor', number>; kutmoqda: Record<'murojaat' | 'azolik' | 'yetakchi' | 'bosqich' | 'volontyor' | 'suhbat' | 'matn', number>; azolar: { jami: number; erkak: number; ayol: number } }

export function hisobotMatni(sarlavha: string, h: Hisob, davr = 'Bugun kelgan', taqqos = 'kechagidan'): string {
  const { yangi: y, kutmoqda: k, azolar: a } = h
  const kut = ([['Murojaatlar', k.murojaat], ['A’zolik arizalari', k.azolik], ['Yetakchi arizalari', k.yetakchi], ['Bosqich arizalari', k.bosqich], ['Volontyorlik arizalari', k.volontyor], ['Telegram suhbatlari', k.suhbat], ['Matndagi xatolar', k.matn]] as const).filter(([, n]) => n > 0)
  return [
    `<b>${xavfsiz(sarlavha)}</b>`,
    ...(h.tashrif ? ['', '<b>Saytga tashrif</b>', `Tashriflar: ${son(h.tashrif.tashrif)}${h.oldingi ? farq(h.tashrif.tashrif, h.oldingi.tashrif) : ''}`, `Ko‘rilgan sahifalar: ${son(h.tashrif.koris)}${h.oldingi ? farq(h.tashrif.koris, h.oldingi.koris) : ''}`, ...(h.oldingi ? [`Qavsda ${taqqos} farqi`] : [])] : []),
    '',
    `<b>${davr} arizalar</b>`,
    `Yangi a’zolar: ${son(y.azolik)}`,
    `Murojaatlar: ${son(y.murojaat)}`,
    `Yetakchi va koordinatorlar: ${son(y.yetakchi)}`,
    `A’zolik bosqichi: ${son(y.bosqich)}`,
    `Volontyorlik: ${son(y.volontyor)}`,
    '',
    '<b>Javob kutmoqda</b>',
    ...(kut.length ? kut.map(([t, n]) => `${t}: ${son(n)}`) : ['Kutayotgan ariza yo‘q']),
    '',
    `<b>Guvohnomali a’zolar: ${son(a.jami)}</b>`,
    `Erkaklar: ${son(a.erkak)}, ayollar: ${son(a.ayol)}`,
  ].join('\n')
}
