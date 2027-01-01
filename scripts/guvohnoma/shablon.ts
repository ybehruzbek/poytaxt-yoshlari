/**
 * A’zolik guvohnomasi va stori plakati shablonlari: qiymatlarsiz tayyor fon rasmlari, qiymatlarning
 * joylashuvi (joy.json) va saytdagi namunalar. Tasdiqlangan dizayn, 2026-12-24.
 *
 * Dizayn o‘zgarsa:  CHROME=/chrome/yo‘li pnpm exec tsx scripts/guvohnoma/shablon.ts
 * `bosma-*` — chop etish uchun 3× (762 dpi), qolganlari ekran uchun 2×.
 * Yetakchi va koordinatorlar guvohnomasi ham shu yerda: rahbar-{lavozim}, rahbarorqa-{lavozim}, rahbarplakat-{lavozim}.
 * Natija: src/lib/guvohnoma/shablon/*.webp + joy.json, public/img/guvohnoma/*.webp
 *
 * Volontyor guvohnomasi (2026-12-28): vol-{daraja}, volorqa-{daraja}, volplakat-{daraja}. Faqat shular kerak bo‘lsa: FAQAT=volontyor
 *
 * Bitta faoliyat turi kerak bo‘lsa: FAQAT=fakyonalish (yoki yetakchi, fakultet, yonalish, hududiy)
 * Faqat stori plakatlari kerak bo‘lsa: FAQAT=plakat (ruschasi bilan: TIL=ru)
 * Faqat uzun nom uchun “Guvohnoma raqami” bo‘lagi kerak bo‘lsa: FAQAT=raqampast
 * Faqat “Ish joyi / O‘qish joyi” bo‘laklari kerak bo‘lsa: FAQAT=yorliq
 *
 * O‘zbekcha matn shu yerda joriy alifboda yoziladi, rasmga YANGI alifboda (Ö Ğ Ş Ç) chiqadi;
 * [lang=en] qismlar o‘girilmaydi.
 */
import fs from 'node:fs'
import path from 'node:path'

import { chromium } from '@playwright/test'
import sharp from 'sharp'

import { toYangiAlifbo } from '../../src/lib/alifbo'

const ILDIZ = path.resolve(import.meta.dirname, '../..')
/** TIL=ru: o‘zbekcha yozuvlar o‘rniga ruscha (ruscha-inglizcha guvohnoma). Matn uzunligi boshqa, shuning uchun joylashuvi ham o‘ziniki: shablon/ru/joy.json. Saytdagi namunalar: public/img/guvohnoma/ru (FAQAT=namuna) */
const RU = process.env.TIL === 'ru'
const RUSCHA: Record<string, string> = {
  Familiyasi: 'Фамилия', Ismi: 'Имя', 'Otasining ismi': 'Отчество', 'Guvohnoma raqami': 'Номер', 'Tug‘ilgan sanasi': 'Дата рождения', Fuqaroligi: 'Гражданство', 'Berilgan sana': 'Дата выдачи', 'Amal qilish muddati': 'Срок действия',
  'Boshlang‘ich tashkilot': 'Первичная организация', 'O‘qish joyi': 'Место учебы', 'Ish joyi': 'Место работы', Telefon: 'Телефон', 'Tasdiqlangan soatlari': 'Подтвержденные часы',
  'A’zolik guvohnomasi': 'Удостоверение члена', 'Volontyor guvohnomasi': 'Удостоверение волонтера', 'Yoshlar yetakchisi guvohnomasi': 'Удостоверение лидера молодежи', 'Koordinator guvohnomasi': 'Удостоверение координатора',
  'O‘zbekiston yoshlar ittifoqi': 'Союз молодежи Узбекистана', 'Toshkent shahar hududiy Kengashi': 'Ташкентский городской Кенгаш',
  'A’ZO': 'ЧЛЕН', FAOL: 'АКТИВИСТ', TASHABBUSKOR: 'ИНИЦИАТОР', PESHQADAM: 'ПЕРЕДОВИК', VOLONTYOR: 'ВОЛОНТЕР', 'LIDER VOLONTYOR': 'ЛИДЕР ВОЛОНТЕРОВ', 'BOSH VOLONTYOR': 'ГЛАВНЫЙ ВОЛОНТЕР', YETAKCHI: 'ЛИДЕР', KOORDINATOR: 'КООРДИНАТОР',
  'Yoshlar yetakchisi': 'Лидер молодежи', 'Fakultet koordinatori': 'Координатор факультета', 'Yo‘nalish koordinatori': 'Координатор направления', 'Fakultet yo‘nalish koordinatori': 'Координатор направления факультета', 'Hududiy koordinator': 'Региональный координатор',
  'Saylangan sana': 'Дата избрания', Fakulteti: 'Факультет', 'Yo‘nalishi': 'Направление', 'Yo‘nalishi va fakulteti': 'Направление, факультет', 'Hududiy guruhi': 'Региональная группа', Jamoasi: 'Команда',
  'Guvohnoma egasi O‘zbekiston yoshlar ittifoqining a’zosi hisoblanadi.': 'Владелец является членом Союза молодежи Узбекистана.', 'Guvohnoma egasi O‘zbekiston yoshlar ittifoqining faol a’zosi hisoblanadi.': 'Владелец является активистом Союза молодежи Узбекистана.',
  'Guvohnoma egasi O‘zbekiston yoshlar ittifoqining tashabbuskor a’zosi hisoblanadi.': 'Владелец является инициатором Союза молодежи Узбекистана.', 'Guvohnoma egasi O‘zbekiston yoshlar ittifoqining peshqadam a’zosi hisoblanadi.': 'Владелец является передовиком Союза молодежи Узбекистана.',
  'Guvohnoma egasi boshlang‘ich tashkilotning yoshlar yetakchisi hisoblanadi.': 'Владелец является лидером молодежи первичной организации.', 'Guvohnoma egasi boshlang‘ich tashkilotning fakultet koordinatori hisoblanadi.': 'Владелец является координатором факультета первичной организации.',
  'Guvohnoma egasi boshlang‘ich tashkilotning yo‘nalish koordinatori hisoblanadi.': 'Владелец является координатором направления первичной организации.', 'Guvohnoma egasi fakultet yoshlar kengashining yo‘nalish koordinatori hisoblanadi.': 'Владелец является координатором направления молодежного кенгаша факультета.',
  'Guvohnoma egasi oliy ta’lim tashkilotlari hududiy guruhining koordinatori hisoblanadi.': 'Владелец координирует региональную группу вузов.',
  'Guvohnoma egasi Kengashning volontyori hisoblanadi.': 'Владелец является волонтером Кенгаша.', 'Guvohnoma egasi Kengashning lider volontyori hisoblanadi.': 'Владелец является лидером волонтеров Кенгаша.', 'Guvohnoma egasi Kengashning bosh volontyori hisoblanadi.': 'Владелец является главным волонтером Кенгаша.',
  'Guvohnoma shaxsni tasdiqlovchi hujjat o‘rnini bosmaydi va boshqa shaxsga berilmaydi.': 'Не заменяет документ, удостоверяющий личность, и не передается другому лицу.', 'Haqiqiyligi QR kod orqali tekshiriladi.': 'Подлинность проверяется по QR-коду.',
  'Haqiqiyligi va tasdiqlangan volontyorlik soatlari old tomondagi QR kod orqali tekshiriladi.': 'Подлинность и часы волонтерства проверяются по QR-коду на лицевой стороне.',
  'Topib olingan guvohnomani quyidagi manzilga topshirish so‘raladi: Toshkent shahri, Olmazor tumani, Universitet ko‘chasi, 4-uy.': 'Найденное удостоверение просим вернуть по адресу: г.\u00a0Ташкент, Алмазарский район, ул. Университетская, 4.',
  'Vakolat muddati tugaganda yoki lavozimdan ozod etilganda guvohnoma o‘z kuchini yo‘qotadi.': 'Теряет силу по окончании срока полномочий или при освобождении от должности.',
  // faqat namunadagi qiymatlar
  Abdurahmonov: 'Абдурахмонов', Muhammadali: 'Мухаммадали', 'Abdulaziz o‘g‘li': 'Абдулазиз угли', 'O‘zbekiston / UZB': 'Узбекистан / UZB', 'Dasturiy injiniring': 'Информатика', 'Volontyorlik va xayriya': 'Волонтерство', 'Talaba qizlar': 'Студентки', '1-guruh': 'Группа 1', Ekologiya: 'Экология', 'Ekologiya, 1-jamoa': 'Экология, команда 1', NAMUNA: 'ОБРАЗЕЦ', 'Siz ham a’zo bo‘ling': 'Вступайте и Вы', 'Siz ham volontyor bo‘ling': 'Станьте волонтером и Вы',
}
const QOLADI = /^(Muhammad al-Xorazmiy|[\d\s.+/-]+$|V-0000)/
/** Bitta yozuvning ruschasi. “Familiyasi / ” kabi bo‘laklar va chetdagi takrorlangan so‘zlar ham shu yerda */
function ruschasi(t: string): string {
  const s = t.replace(/\s+/g, ' ').trim()
  if (/[а-яё]/i.test(s)) return t
  if (!s || s === '/' || QOLADI.test(s)) return t
  const yorliq = s.replace(/ ?\/$/, '')
  if (RUSCHA[yorliq]) return t.replace(t.trim(), `${RUSCHA[yorliq]}${yorliq === s ? '' : ' /'}`)
  const soz = Object.keys(RUSCHA).find((k) => k === k.toUpperCase() && s.split(k).join('').trim() === '')
  if (soz) return t.split(soz).join(RUSCHA[soz])
  yetishmaydi.add(s)
  return t
}
/** Stori plakatidagi katta yozuv: so‘z tartibi boshqa, shuning uchun to‘liq yozilgan. Jins bildirmaydigan shakl tanlangan */
const MEN_RU: Record<string, string> = {
  azo: 'Я — член Союза молодежи Узбекистана', faol: 'Я — активист Союза молодежи Узбекистана', tashabbuskor: 'Я — инициатор Союза молодежи Узбекистана', peshqadam: 'Я — передовик Союза молодежи Узбекистана',
  yetakchi: 'Я — лидер<br>молодежи', fakultet: 'Я — координатор<br>факультета', yonalish: 'Я — координатор<br>направления', fakyonalish: 'Я — координатор<br><span style="font-size:.78em">направления факультета</span>', hududiy: 'Я — региональный<br>координатор',
  volontyor: 'Я — волонтер', lider: 'Я — лидер<br>волонтеров', bosh: 'Я — главный<br>волонтер',
}
const yetishmaydi = new Set<string>()
const sigmadi = new Set<string>()
const CHIQ = path.join(ILDIZ, 'src/lib/guvohnoma/shablon', RU ? 'ru' : '')
const NAMUNA = path.join(ILDIZ, 'public/img/guvohnoma', RU ? 'ru' : '')

type Daraja = { k: string; nom: string; en: string; c: [string, string, string]; matn: string; az: [string, string]; men: string; tq: [string, string] }
const DARAJA: Daraja[] = [
  { k: 'azo', nom: 'A’ZO', en: 'MEMBER', c: ['#2f9e3f', '#2a9a9a', '#2b67b5'], matn: '#fff', az: ['a’zosi', 'a member'], men: 'ittifoqi a’zosiman', tq: ['#1f7f38', '#1d5a86'] },
  { k: 'faol', nom: 'FAOL', en: 'ACTIVE MEMBER', c: ['#2b67b5', '#2f7fd0', '#174a96'], matn: '#fff', az: ['faol a’zosi', 'an active member'], men: 'ittifoqining faol a’zosiman', tq: ['#2560ab', '#143d7c'] },
  { k: 'tashabbuskor', nom: 'TASHABBUSKOR', en: 'INITIATOR', c: ['#e8662a', '#ff854b', '#d2521a'], matn: '#fff', az: ['tashabbuskor a’zosi', 'an initiator member'], men: 'ittifoqining tashabbuskor a’zosiman', tq: ['#dd5c22', '#b8430f'] },
  { k: 'peshqadam', nom: 'PESHQADAM', en: 'LEADING MEMBER', c: ['#532822', '#7a4032', '#3d1b16'], matn: '#ffd25a', az: ['peshqadam a’zosi', 'a leading member'], men: 'ittifoqining peshqadam a’zosiman', tq: ['#5a2c25', '#35160f'] },
]

/* ---------- yetakchi va koordinatorlar ---------- */
type Lavozim = { k: string; men: string; bosh: string; boshEn: string; nom: string; en: string; enOld?: string; c: string; maydon: [string, string, string]; gap: [string, string]; chet: string }
const TILLA = '#c2a15a'
const KOORD = { bosh: 'Koordinator guvohnomasi', boshEn: 'Coordinator card', chet: 'KOORDINATOR' }
// ranglar foydalanuvchi bilan tanlangan (2026-12-30): vazmin, bir-biridan aniq farqlanadi — to‘q ko‘k, o‘rmon yashili, grafit, bordo, bronza
const LAVOZIM: Lavozim[] = [
  { k: 'yetakchi', men: 'Men yoshlar<br>yetakchisiman', bosh: 'Yoshlar yetakchisi guvohnomasi', boshEn: 'Youth leader card', chet: 'YETAKCHI', nom: 'Yoshlar yetakchisi', en: 'Youth Leader', c: '#0f2242', maydon: ['Saylangan sana', 'Elected on', '00.00.0000'], gap: ['Guvohnoma egasi boshlang‘ich tashkilotning yoshlar yetakchisi hisoblanadi.', 'The holder is the youth leader of the primary organisation.'] },
  { k: 'fakultet', men: 'Men fakultet<br>koordinatoriman', ...KOORD, nom: 'Fakultet koordinatori', en: 'Faculty Coordinator', c: '#143d30', maydon: ['Fakulteti', 'Faculty', 'Dasturiy injiniring'], gap: ['Guvohnoma egasi boshlang‘ich tashkilotning fakultet koordinatori hisoblanadi.', 'The holder is a faculty coordinator of the primary organisation.'] },
  { k: 'yonalish', men: 'Men yo‘nalish<br>koordinatoriman', ...KOORD, nom: 'Yo‘nalish koordinatori', en: 'Direction Coordinator', c: '#363a42', maydon: ['Yo‘nalishi', 'Direction', 'Volontyorlik va xayriya'], gap: ['Guvohnoma egasi boshlang‘ich tashkilotning yo‘nalish koordinatori hisoblanadi.', 'The holder is a direction coordinator of the primary organisation.'] },
  { k: 'fakyonalish', men: 'Men fakultet yo‘nalish<br>koordinatoriman', ...KOORD, nom: 'Fakultet yo‘nalish koordinatori', en: 'Faculty Direction Coordinator', enOld: 'Faculty Direction', c: '#551828', maydon: ['Yo‘nalishi va fakulteti', 'Direction', 'Talaba qizlar'], gap: ['Guvohnoma egasi fakultet yoshlar kengashining yo‘nalish koordinatori hisoblanadi.', 'The holder is a direction coordinator of the faculty youth council.'] },
  { k: 'hududiy', men: 'Men hududiy<br>koordinatorman', ...KOORD, nom: 'Hududiy koordinator', en: 'Regional Coordinator', c: '#5e4522', maydon: ['Hududiy guruhi', 'Regional group', '1-guruh'], gap: ['Guvohnoma egasi oliy ta’lim tashkilotlari hududiy guruhining koordinatori hisoblanadi.', 'The holder coordinates a regional group of universities.'] },
]

let nid = 0

/* ---------- milliy naqsh: sakkiz qirrali yulduz va xoch (girih) ---------- */
const yulduz = (cx: number, cy: number, r: number, m = 1) =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const q = r * m * (i % 2 ? 0.7654 : 1)
    return `${(cx + q * Math.cos(a)).toFixed(2)} ${(cy + q * Math.sin(a)).toFixed(2)}`
  })
const shakl = (cx: number, cy: number, r: number, m = 1) => `M${yulduz(cx, cy, r, m).join('L')}Z`

function naqsh(w: number, h: number, qadam: number, rang: string, xira: number, sw = 0.8) {
  const R = qadam / 2
  let katta = ''
  let ichki = ''
  for (let y = 0; y <= h + R; y += qadam)
    for (let x = 0; x <= w + R; x += qadam) {
      katta += shakl(x, y, R)
      ichki += shakl(x, y, R, 0.5)
      const t = yulduz(x, y, R)
      const n = yulduz(x, y, R, 0.5)
      for (let i = 1; i < 16; i += 2) ichki += `M${n[i]}L${t[i]}`
      const [X, Y, k] = [x + R, y + R, R * 0.3]
      ichki += `M${X} ${Y - k}L${X + k} ${Y}L${X} ${Y + k}L${X - k} ${Y}Z`
    }
  return `<g fill="none" stroke="${rang}" stroke-width="${sw}" opacity="${xira}"><path d="${katta}"/><path d="${ichki}" opacity=".6"/></g>`
}

/** Pastki hoshiya: bir qator yulduz koshinlar */
function hoshiya(w: number, y: number, h: number, c: string[]) {
  const id = `h${nid++}`
  const son = Math.round(w / h)
  const st = w / son
  const R = st / 2
  const cy = y + h / 2
  let a = ''
  let o = ''
  let u = ''
  for (let i = 0; i <= son; i++) {
    const x = i * st
    a += shakl(x, cy, R, 0.93)
    o += shakl(x, cy, R, 0.56)
    for (const z of [-1, 1]) {
      const [X, Y] = [x + R, cy + z * (h / 2 - 1)]
      u += `M${(X - R * 0.3).toFixed(1)} ${Y}L${X.toFixed(1)} ${(Y - z * R * 0.42).toFixed(1)}L${(X + R * 0.3).toFixed(1)} ${Y}Z`
    }
  }
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="${w}" y1="0" y2="0"><stop stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs><rect y="${y}" width="${w}" height="${h}" fill="#fff" opacity=".85"/><path d="${a}" fill="url(#${id})"/><path d="${o}" fill="#fff"/><path d="${u}" fill="url(#${id})" opacity=".75"/><path d="M0 ${y - 1.5}H${w}M0 ${y + h + 1.5}H${w}" stroke="url(#${id})" stroke-width="1.8"/>`
}

/* ---------- karta foni ---------- */
const svg = (w: number, h: number, ich: string) => `<svg class="fon" viewBox="0 0 ${w} ${h}">${ich}</svg>`

function yolak(d: Daraja) {
  const id = `y${nid++}`
  return `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${d.c[0]}"/><stop offset="1" stop-color="${d.c[2]}"/></linearGradient><clipPath id="${id}c"><path d="M796 0H856V490H796Z"/></clipPath></defs><g clip-path="url(#${id}c)"><rect x="796" width="60" height="490" fill="url(#${id})"/><g transform="translate(796 0)">${naqsh(60, 492, 30, d.matn, 0.26, 0.7)}</g></g><text transform="translate(834 466) rotate(-90)" font-family="Montserrat" font-size="36" font-weight="800" letter-spacing="1" fill="${d.matn}">${d.nom}</text><text lang="en" transform="translate(833 30) rotate(-90)" text-anchor="end" font-family="Inter" font-size="13.5" font-weight="700" letter-spacing=".6" fill="${d.matn}">${d.en}</text>`
}

function kartaFoni(d: Daraja, yon: boolean) {
  const id = `f${nid++}`
  const mayda = `${d.nom}  `.repeat(Math.ceil(76 / (d.nom.length + 2)))
  return svg(
    856,
    540,
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fdfffd"/><stop offset=".55" stop-color="#eff8f1"/><stop offset="1" stop-color="#e4f0fa"/></linearGradient></defs><rect width="856" height="540" fill="url(#${id})"/>${naqsh(856, 540, 53.5, '#5fae78', 0.3)}<text transform="translate(21 482) rotate(-90)" font-family="Inter" font-size="9.5" font-weight="700" letter-spacing="1.6" fill="${d.c[0]}" opacity=".85">${mayda}</text>${yon ? yolak(d) : ''}${hoshiya(856, 490, 34, d.c)}`,
  )
}

/* ---------- matnlar ---------- */
const LOGO = `<img class="logo" src="data:image/png;base64,${fs.readFileSync(path.join(ILDIZ, 'public/img/ittifoq-logo-uz.png'.replace('-uz', RU ? '-ru' : '-uz'))).toString('base64')}">`
const f = (uz: string, en: string, qiymat: string, v: string, c = '') =>
  `<div class="f ${c}"><small>${uz} / <span lang="en">${en}</span></small><b data-v="${v}">${qiymat}</b></div>`

const FIO = f('Familiyasi', 'Surname', 'Abdurahmonov', 'familiya') + f('Ismi', 'Given name', 'Muhammadali', 'ism') + f('Otasining ismi', 'Patronymic', 'Abdulaziz o‘g‘li', 'ota')
const RAQAM = (c = '') => f('Guvohnoma raqami', 'Card No.', '0000-00000', 'raqam', c)
const TUGILGAN = f('Tug‘ilgan sanasi', 'Date of birth', '15.03.2006', 'tugilgan')
const FUQAROLIK = f('Fuqaroligi', 'Citizenship', 'O‘zbekiston / UZB', 'fuqarolik')
const BERILGAN = f('Berilgan sana', 'Date of issue', '24.12.2026', 'berilgan')
const AMAL = f('Amal qilish muddati', 'Date of expiry', '14.03.2037', 'amal')
const TASHKILOT = (br: boolean) =>
  `<div class="f tash"><small>Boshlang‘ich tashkilot / ${br ? '<br>' : ''}<span lang="en">Primary organisation</span></small><b data-v="tashkilot">Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti</b></div>`
const SOYA =
  '<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#dde6ee"/><path d="M18 400C20 334 62 312 108 296C124 290 126 280 126 262C104 244 92 214 92 178C92 128 114 98 150 98S208 128 208 178C208 214 196 244 174 262C174 280 176 290 192 296C238 312 280 334 282 400Z" fill="#9fb2c4"/></svg>'

const old = (d: Daraja, suratli: boolean) =>
  `${kartaFoni(d, true)}${LOGO}<div class="bosh"><h1>A’zolik guvohnomasi</h1><p lang="en">Uzbekistan Youth Union <i>Membership card</i></p></div>` +
  (suratli
    ? `<div class="surat" data-v="surat">${SOYA}</div>${RAQAM('no')}<div class="ust">${FIO}${TUGILGAN}${FUQAROLIK}</div>${TASHKILOT(true)}<div class="ong">${BERILGAN}${AMAL}</div>`
    : `<div class="fio">${FIO}</div>${TASHKILOT(false)}<div class="sana">${RAQAM()}${TUGILGAN}${FUQAROLIK}${BERILGAN}${AMAL}</div>`)

const gap = (uz: string, en: string) => `<p>${uz}<span lang="en">${en}</span></p>`
const UMUMIY = `${gap('Guvohnoma shaxsni tasdiqlovchi hujjat o‘rnini bosmaydi va boshqa shaxsga berilmaydi.', 'Not an identity document. Not transferable.')}${gap('Haqiqiyligi QR kod orqali tekshiriladi.', 'Scan the QR code to verify this card.')}${gap('Topib olingan guvohnomani quyidagi manzilga topshirish so‘raladi: Toshkent shahri, Olmazor tumani, Universitet&nbsp;ko‘chasi,&nbsp;4-uy.', 'If found, return to: 4 Universitet Street, Olmazor District, Tashkent.')}<div class="r">${RAQAM()}<div class="f"><small>Telefon / <span lang="en">Phone</span></small><b>+998 71 246-10-70</b></div></div>`
const orqa = (d: Daraja) =>
  `${kartaFoni(d, false)}<div class="qb"><div class="qr" data-v="qr"></div></div>${LOGO}<div class="om"><h2 style="color:${d.c[0]}">O‘zbekiston yoshlar ittifoqi</h2><h3 lang="en">Uzbekistan Youth Union</h3>${gap(`Guvohnoma egasi O‘zbekiston yoshlar ittifoqining ${d.az[0]} hisoblanadi.`, `The holder is ${d.az[1]} of the Uzbekistan Youth Union.`)}${UMUMIY}</div>`

/** Yetakchi va koordinator guvohnomasi: vazmin to‘q rang, tilla chiziq, to‘g‘ri burchaklar */
const rahbarFon = (d: Lavozim, ich: string) => {
  const id = `r${nid++}`
  return svg(856, 540, `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#f7f8fa"/><stop offset="1" stop-color="#edf0f4"/></linearGradient></defs><rect width="856" height="540" fill="url(#${id})"/>${naqsh(856, 540, 53.5, '#93a5b8', 0.3)}${ich}${hoshiya(856, 494, 26, [d.c, TILLA, d.c])}`)
}
const rahbarOld = (d: Lavozim) => {
  const id = `s${nid++}`
  return `${rahbarFon(d, `<rect width="856" height="124" fill="#fff"/><clipPath id="${id}"><path d="M282 0H856V124H282Z"/></clipPath><rect x="282" width="574" height="124" fill="${d.c}"/><g clip-path="url(#${id})"><g transform="translate(282 0)">${naqsh(574, 124, 41.33, '#fff', 0.13)}</g></g><rect y="124" width="856" height="3" fill="${TILLA}"/>`)}${LOGO}<div class="sb"><h1 class="${d.bosh.length > 26 ? 'uzun' : ''}">${d.bosh}</h1><p lang="en">Uzbekistan Youth Union<i></i>${d.boshEn}</p></div><div class="lv ${d.enOld ? 'uzun' : ''}" style="color:${d.c}"><b>${d.nom}</b><span lang="en">${d.enOld ?? d.en}</span></div><div class="surat" data-v="surat">${SOYA}</div><div class="u1">${FIO}</div><div class="u2">${f(d.maydon[0], d.maydon[1], d.maydon[2], 'maydon', 'odd')}${RAQAM()}</div><div class="u3"><div class="f tash9"><small>Boshlang‘ich tashkilot / <span lang="en">Primary organisation</span></small><b data-v="tashkilot">Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti</b></div></div><div class="u4">${BERILGAN}</div><div class="u5">${f('Amal qilish muddati', 'Date of expiry', '00.00.0000', 'amal')}</div>`
}
const rahbarOrqa = (d: Lavozim) =>
  `${rahbarFon(d, `<text transform="translate(21 482) rotate(-90)" font-family="Inter" font-size="9.5" font-weight="700" letter-spacing="1.6" fill="${d.c}" opacity=".85">${`${d.chet}  `.repeat(Math.floor(60 / (d.chet.length + 2)))}</text><rect width="856" height="42" fill="${d.c}"/><rect y="42" width="856" height="2.5" fill="${TILLA}"/>`)}<div class="us"><b>${d.nom}</b><span lang="en">${d.en}</span></div><div class="qb"><div class="qr" data-v="qr"></div></div>${LOGO}<div class="om"><h2 style="color:${d.c}">O‘zbekiston yoshlar ittifoqi</h2><h3 lang="en">Uzbekistan Youth Union</h3>${gap(...d.gap)}${gap('Vakolat muddati tugaganda yoki lavozimdan ozod etilganda guvohnoma o‘z kuchini yo‘qotadi.', 'Void when the holder’s term ends or they leave the post.')}${UMUMIY}</div>`

/** Stori plakati: karta o‘rni bo‘sh, unga guvohnomaning old tomoni o‘zgarishsiz qo‘yiladi */
function plakat(d: Daraja) {
  const id = `p${nid++}`
  return `${svg(1080, 1920, `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${d.tq[0]}"/><stop offset="1" stop-color="${d.tq[1]}"/></linearGradient><clipPath id="${id}b"><rect y="953" width="1080" height="967"/></clipPath><clipPath id="${id}a"><rect width="1080" height="953"/></clipPath></defs><rect width="1080" height="1920" fill="#fbfcfb"/><g clip-path="url(#${id}a)">${naqsh(1080, 953, 90, d.c[0], 0.13, 1.4)}</g><rect y="953" width="1080" height="967" fill="url(#${id})"/><g clip-path="url(#${id}b)">${naqsh(1080, 1920, 90, d.matn, 0.13, 1.4)}</g>${hoshiya(1080, 1752, 72, d.c)}`)}${LOGO}<h2 style="color:${d.tq[0]}">${RU ? MEN_RU[d.k] : `Men O‘zbekiston yoshlar ${d.men}`}</h2><div class="pk" data-v="karta"></div><div class="pp" style="color:${d.k === 'peshqadam' ? '#ffd25a' : '#fff'}"><p>Siz ham a’zo bo‘ling</p><b lang="en">yoshkent.uz</b></div>`
}

/** Yetakchi va koordinatorlar storisi: tepasi och, pasti lavozimning to‘q rangida, tilla chiziq (A variant, 2026-12-24) */
const rahbarPlakat = (d: Lavozim) => {
  const id = `q${nid++}`
  return `${svg(1080, 1920, `<defs><clipPath id="${id}a"><rect width="1080" height="953"/></clipPath><clipPath id="${id}b"><rect y="953" width="1080" height="967"/></clipPath></defs><rect width="1080" height="1920" fill="#fbfbfc"/><g clip-path="url(#${id}a)">${naqsh(1080, 953, 90, '#93a5b8', 0.22, 1.4)}</g><rect y="953" width="1080" height="967" fill="${d.c}"/><g clip-path="url(#${id}b)">${naqsh(1080, 1920, 90, '#fff', 0.1, 1.4)}</g><rect y="950" width="1080" height="6" fill="${TILLA}"/>${hoshiya(1080, 1752, 72, [d.c, TILLA, d.c])}`)}${LOGO}<h2 style="color:${d.c}">${RU ? MEN_RU[d.k] : `${d.men}`}</h2><div class="pk" data-v="karta"></div><div class="pp"><p>Siz ham a’zo bo‘ling</p><b lang="en">yoshkent.uz</b></div>`
}

/* ---------- volontyor guvohnomasi: feruza, a’zolik guvohnomasi oilasida (tasdiqlangan 2026-12-28) ---------- */
const FERUZA = '#0b8a86'
type Vol = { k: string; n: 1 | 3 | 5; t: string; en: string; c: [string, string]; m: string; h: string[]; az: string; azEn: string; joy: [string, string, string]; men: string; belgi: [string, string] }
const VOLONTYOR: Vol[] = [
  { k: 'volontyor', n: 1, t: 'VOLONTYOR', en: 'VOLUNTEER', c: ['#12a19a', '#0a6f78'], m: '#fff', h: ['#12a19a', '#0b8a86', '#0a6f78'], az: 'volontyori', azEn: 'a volunteer', joy: ['Yo‘nalishi', 'Area', 'Ekologiya'], men: 'Men<br>volontyorman', belgi: ['#19b3a6', '#0a7c80'] },
  { k: 'lider', n: 3, t: 'LIDER VOLONTYOR', en: 'TEAM LEADER', c: ['#0d6f86', '#0b4766'], m: '#fff', h: ['#0b8a86', '#0d6f86', '#0b4766'], az: 'lider volontyori', azEn: 'a volunteer team leader', joy: ['Jamoasi', 'Team', 'Ekologiya, 1-jamoa'], men: 'Men lider<br>volontyorman', belgi: ['#1a93a6', '#0b5673'] },
  { k: 'bosh', n: 5, t: 'BOSH VOLONTYOR', en: 'HEAD VOLUNTEER', c: ['#0b4452', '#08262f'], m: '#ffd25a', h: ['#0b8a86', '#0b4452', '#08262f'], az: 'bosh volontyori', azEn: 'a head volunteer', joy: ['Yo‘nalishi', 'Area', 'Ekologiya'], men: 'Men bosh<br>volontyorman', belgi: ['#14808f', '#0b4452'] },
]
/** Volontyorlik belgisi: qo‘lini ko‘targan inson, shakli “V” harfi. Volontyorda bitta, lider volontyorda uchta, bosh volontyorda beshta inson */
const QOL = 'M-54 -47C-44 -12 -24 30 .3 56L.3 6C-14 -10 -28 -32 -37 -53A9 9 0 0 0 -54 -47Z'
const inson = (x: number, y: number, k: number, chap: string, ong = chap) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="${QOL}" fill="${chap}"/><path d="${QOL}" transform="scale(-1 1)" fill="${ong}"/><circle cy="-31" r="18" fill="${ong}"/></g>`
function volBelgi(cx: number, cy: number, d: Vol) {
  const [y1, y2, k1, k2] = ['#7cc9c3', '#5fb0b0', '#bfe3e0', '#a5d3d2']
  const yon = d.n === 1 ? [] : d.n === 3 ? [[-90, 18, 0.98, y1, y2], [90, 18, 0.98, y1, y2]] : [[-108, 28, 0.72, k1, k2], [108, 28, 0.72, k1, k2], [-66, 12, 0.92, y1, y2], [66, 12, 0.92, y1, y2]]
  return yon.map(([x, y, k, a, b]) => inson(cx + Number(x), cy + Number(y), Number(k), String(a), String(b))).join('') + inson(cx, cy, d.n === 1 ? 1.85 : d.n === 3 ? 1.4 : 1.22, ...d.belgi)
}
function volFon(d: Vol, ich: string) {
  const id = `v${nid++}`
  return svg(856, 540, `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="#fdffff"/><stop offset=".55" stop-color="#eef8f7"/><stop offset="1" stop-color="#dff1f2"/></linearGradient></defs><rect width="856" height="540" fill="url(#${id})"/>${naqsh(856, 540, 53.5, '#4aa9a6', 0.3)}<text transform="translate(21 482) rotate(-90)" font-family="Inter" font-size="9.5" font-weight="700" letter-spacing="1.6" fill="${FERUZA}" opacity=".85">${'VOLONTYOR  '.repeat(6)}</text>${ich}${hoshiya(856, 490, 34, d.h)}`)
}
function volOld(d: Vol) {
  const id = `w${nid++}`
  const tasma = `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${d.c[0]}"/><stop offset="1" stop-color="${d.c[1]}"/></linearGradient><clipPath id="${id}c"><path d="M796 0H856V490H796Z"/></clipPath></defs><g clip-path="url(#${id}c)"><rect x="796" width="60" height="490" fill="url(#${id})"/>${naqsh(856, 490, 53.5, '#fff', 0.18)}</g>${inson(826, 44, 0.42, d.m)}<text transform="translate(838 474) rotate(-90)" font-family="Montserrat" font-weight="800" font-size="${d.n > 1 ? 23.5 : 28}" fill="${d.m}">${d.t}</text><text lang="en" transform="translate(831 ${d.n === 5 ? 212 : d.n === 3 ? 196 : 200}) rotate(-90)" font-family="Montserrat" font-weight="700" font-size="${d.n === 5 ? 13 : 14}" letter-spacing=".5" fill="${d.m}">${d.en}</text>`
  return `${volFon(d, tasma)}${LOGO}<div class="bosh"><h1>Volontyor guvohnomasi</h1><p lang="en">Uzbekistan Youth Union <i>Volunteer card</i></p></div><div class="surat" data-v="surat">${SOYA}</div>${f('Guvohnoma raqami', 'Card No.', 'V-0000-0000', 'raqam', 'no')}<div class="ust">${FIO}${f('Tug‘ilgan sanasi', 'Date of birth', '00.00.0000', 'tugilgan')}${f(d.joy[0], d.joy[1], d.joy[2], 'yonalish')}</div><div class="vqr"><div data-v="qr"></div></div><div class="ost">Tasdiqlangan soatlari<span lang="en">Confirmed hours</span></div><div class="ong">${f('Berilgan sana', 'Date of issue', '00.00.0000', 'berilgan')}${f('Amal qilish muddati', 'Date of expiry', '00.00.0000', 'amal')}</div>`
}
const volOrqa = (d: Vol) =>
  `${volFon(d, volBelgi(180, 184, d))}${LOGO}<div class="om"><h2>O‘zbekiston yoshlar ittifoqi</h2><h4>Toshkent shahar hududiy Kengashi</h4><h3 lang="en">Uzbekistan Youth Union, Tashkent City Council</h3>${gap(`Guvohnoma egasi Kengashning ${d.az} hisoblanadi.`, `The holder is ${d.azEn} of the Council.`)}${gap('Haqiqiyligi va tasdiqlangan volontyorlik soatlari old tomondagi QR kod orqali tekshiriladi.', 'Scan the QR code on the front to verify the card and hours.')}${gap('Guvohnoma shaxsni tasdiqlovchi hujjat o‘rnini bosmaydi va boshqa shaxsga berilmaydi.', 'Not an identity document. Not transferable.')}${gap('Topib olingan guvohnomani quyidagi manzilga topshirish so‘raladi: Toshkent shahri, Olmazor tumani, Universitet ko‘chasi, 4-uy.', 'If found, return to: 4 Universitet Street, Olmazor District, Tashkent.')}<div class="ikki">${f('Guvohnoma raqami', 'Card No.', 'V-0000-0000', 'raqam')}<div class="f"><small>Telefon / <span lang="en">Phone</span></small><b>+998 71 246-10-70</b></div></div></div>`
function volPlakat(d: Vol) {
  const id = `z${nid++}`
  return `${svg(1080, 1920, `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${d.c[0]}"/><stop offset="1" stop-color="${d.c[1]}"/></linearGradient><clipPath id="${id}a"><rect width="1080" height="953"/></clipPath><clipPath id="${id}b"><rect y="953" width="1080" height="967"/></clipPath></defs><rect width="1080" height="1920" fill="#fbfdfd"/><g clip-path="url(#${id}a)">${naqsh(1080, 953, 90, FERUZA, 0.15, 1.4)}</g><rect y="953" width="1080" height="967" fill="url(#${id})"/><g clip-path="url(#${id}b)">${naqsh(1080, 1920, 90, '#fff', 0.12, 1.4)}</g>${hoshiya(1080, 1752, 72, d.h)}`)}${LOGO}<h2 style="color:${d.belgi[1]}">${RU ? MEN_RU[d.k] : `${d.men}`}</h2><div class="pk" data-v="karta"></div><div class="pp" style="color:${d.m}"><p>Siz ham volontyor bo‘ling</p><b lang="en">yoshkent.uz</b></div>`
}

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}body{font-family:Inter,sans-serif;color:#10243a;-webkit-font-smoothing:antialiased}
#x{position:relative;overflow:hidden}.fon{position:absolute;inset:0;width:100%;height:100%}#x>*:not(.fon){position:absolute}
.karta{width:856px;height:540px}.logo{display:block;left:40px;top:26px;height:86px}
.bosh{left:282px;top:36px}h1{font:800 38.4px/1 Montserrat;letter-spacing:-.6px;text-transform:uppercase;color:#1f7f38;white-space:nowrap}.bosh p{font:700 17.4px/1 Montserrat;color:#1f5fae;text-transform:uppercase;margin-top:9px;white-space:nowrap}.bosh i{font-style:normal;color:#1f7f38;margin-left:8px}
.f small{display:block;font-size:15.5px;line-height:18px;color:#26384a;white-space:nowrap}.f small span{color:#5a6f83}.f b{display:block;font-size:22.5px;line-height:25px;font-weight:600;letter-spacing:-.1px;text-transform:uppercase;white-space:nowrap}
.f.tash{text-align:right;right:78px}.f.tash b{text-transform:none;font-size:18.5px;line-height:24px;white-space:normal}
.surat{left:40px;top:136px;width:214px;height:285px;border-radius:4px;overflow:hidden;outline:1px solid rgba(16,36,58,.28)}.surat svg{display:block;width:100%;height:100%}
.f.no{left:40px;top:432px}.f.no small{font-size:14.6px}.ust{left:282px;top:134px;display:flex;flex-direction:column;gap:31.6px}.ust .f,.ong .f{height:43px}.ong{right:78px;top:357.8px;text-align:right;display:flex;flex-direction:column;gap:31.6px}.suratli .tash{top:134px;width:262px}
.fio{left:40px;top:140px;display:flex;flex-direction:column;gap:12px}.fio .f b{font-size:29px;line-height:32px;font-weight:700}.suratsiz .tash{top:140px;width:300px}.sana{left:40px;top:352px;display:grid;grid-template-columns:262px 262px 210px;gap:31px 0}
.qb{left:40px;top:38px;width:280px;background:#fff;padding:15px;border-radius:4px;outline:1px solid rgba(16,36,58,.28)}.qr{height:250px}.orqa .logo{left:76px;top:352px}
.om{left:356px;right:34px;top:36px;bottom:60px;display:flex;flex-direction:column;gap:9px}.om h2{font:800 25.5px/1.15 Montserrat;letter-spacing:-.4px;text-transform:uppercase;white-space:nowrap}.om h3{font:700 17px/1 Montserrat;color:#1f5fae;text-transform:uppercase;margin:-3px 0 5px}.om p{font-size:17.5px;line-height:22px}.om p span{display:block;font-size:14.5px;line-height:18.5px;color:#4a6075}.om .r{margin-top:auto;display:flex;gap:44px}
.nam{right:0;bottom:0;background:#10243a;color:#fff;font:700 13px Inter;padding:3px 15px 4px 11px;border-radius:10px 0 0 0}
.plakat{width:1080px;height:1920px}.plakat .logo{height:134px;left:377px;top:274px}.plakat h2{left:70px;right:70px;top:422px;text-align:center;font:800 64px/1.1 Montserrat;letter-spacing:-1.4px;text-wrap:balance}.pk{left:66px;top:654px;width:948px;height:598px;border-radius:35px;background:#eff8f1;box-shadow:0 2px 4px rgba(0,0,0,.25),0 34px 80px rgba(8,18,36,.42)}.pp{left:0;right:0;top:1330px;text-align:center}.pp p{font:700 44px/1.2 Montserrat}.pp b{display:block;font:800 88px/1.15 Montserrat;letter-spacing:-1.5px;margin-top:10px}
.rahbar .logo{left:36px;top:20px;height:86px}.sb{left:282px;right:0;top:0;height:124px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:13px}.sb h1{color:#fff;font-size:29.5px;font-weight:700;letter-spacing:.2px}.sb h1.uzun{font-size:26px;letter-spacing:0}.sb p{font:700 13.6px/1 Montserrat;color:#e3cf9d;text-transform:uppercase;letter-spacing:.9px;display:flex;align-items:center;white-space:nowrap}.sb i{width:4px;height:4px;border-radius:50%;background:#e3cf9d;margin:0 10px}
.lv{left:40px;top:146px;width:528px;height:36px;display:flex;align-items:baseline;justify-content:space-between;border-bottom:1.5px solid #c2a15a;text-transform:uppercase;white-space:nowrap}.lv b{font:700 23px/1 Montserrat;letter-spacing:.2px}.lv span{font:700 13.6px/1 Montserrat;color:#5a6f83;letter-spacing:.6px}.lv.uzun b{font-size:19px;letter-spacing:0}.lv.uzun span{font-size:11px;letter-spacing:.2px}
.rahbar .surat{left:auto;right:40px;top:153px;width:214px;height:300px;border-radius:2px;outline:1px solid #b9c3ce;border:5px solid #fff}.u1,.u2{top:200px;display:flex;flex-direction:column;gap:6px}.u1,.u3,.u4{left:40px}.u2,.u5{left:322px}.u3{top:351px;width:530px}.u4,.u5{top:433px}.f.odd b{text-transform:none}.f.tash9 b{text-transform:none;white-space:normal;font-size:19px;line-height:24px}
.us{left:40px;right:40px;top:0;height:42px;display:flex;align-items:center;justify-content:space-between;text-transform:uppercase;white-space:nowrap;color:#fff}.us b{font:800 21px/1 Montserrat}.us span{font:700 15px/1 Montserrat;letter-spacing:.3px;color:#e3cf9d}
.rahbarorqa .qb{top:62px;width:270px}.rahbarorqa .qr{height:240px}.rahbarorqa .logo{left:73px;top:352px}.rahbarorqa .om{top:54px;bottom:52px;gap:6.5px}.rahbarorqa .om p{font-size:16px;line-height:20px}.rahbarorqa .om p span{font-size:13.6px;line-height:17px}.rahbarorqa .om h2{font-size:24px}.rahbarorqa .om h3{font-size:15px;margin-bottom:3px}
.plakat.rp .logo{height:126px;left:390px;top:262px}.plakat.rp h2{top:424px;font-size:76px;line-height:1.06;letter-spacing:-1.6px}.rp .pp{color:#fff}.rp .pp b{color:#e3cf9d}
.vol h1{font-size:32px;color:${FERUZA}}.vol .bosh{top:38px}.vol .bosh p{margin-top:10px}.vol .bosh i{color:${FERUZA}}.vol .surat{left:40px;top:136px}.vqr{right:78px;top:138px;width:148px;height:148px;background:#fff;padding:9px;border-radius:4px;outline:1px solid rgba(16,36,58,.28)}.vqr div{height:130px}.ost{right:78px;top:293px;width:170px;text-align:right;font-size:14px;line-height:17px;color:#26384a}.ost span{display:block;color:#5a6f83}
.volorqa .om{left:348px;right:34px;top:32px;bottom:auto;display:block}.volorqa .om h2{color:${FERUZA}}.volorqa .om h4{font:700 18.5px/1.35 Montserrat}.volorqa .om h3{font:700 13.4px/1.5 Montserrat;white-space:nowrap}.volorqa .om p{font-size:16.6px;line-height:21px;margin-top:10px;text-wrap:balance}.volorqa .om p span{display:block;font-size:13.8px;line-height:18px;color:#5a6f83}.ikki{display:flex;gap:44px;margin-top:14px}.plakat.vp h2{font-size:84px;line-height:1.04;letter-spacing:-2px;top:426px}
.shablon b[data-v]{color:transparent}.shablon .surat svg{display:none}.shablon .surat{background:#dde6ee}`

type Joy = { x: number; y: number; w: number; h: number; fs: number; lh: number }

async function main() {
  fs.mkdirSync(CHIQ, { recursive: true })
  fs.mkdirSync(NAMUNA, { recursive: true })
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined })
  const ekran = await b.newPage({ viewport: { width: 1100, height: 1950 }, deviceScaleFactor: 2 })
  const bosma = await b.newPage({ viewport: { width: 1100, height: 1950 }, deviceScaleFactor: 3 })
  const joy: Record<string, Record<string, Joy>> = {}

  /** Karta HTML’ini ochadi va o‘zbekcha matnni yangi alifboga o‘giradi */
  async function sahifa(p: typeof ekran, cls: string, ich: string, qoshimcha = '') {
    await p.setContent(
      `<!DOCTYPE html><html lang="uz"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Montserrat:wght@700;800&display=swap"><style>${CSS}</style><div id="x" class="${cls}">${ich}${qoshimcha}</div></html>`,
      { waitUntil: 'networkidle' },
    )
    // o‘zbekcha matn → yangi alifbo
    const matnlar = await p.evaluate(() => {
      const w = document.createTreeWalker(document.getElementById('x')!, NodeFilter.SHOW_TEXT)
      const n: Text[] = []
      while (w.nextNode()) if (!(w.currentNode as Text).parentElement!.closest('[lang=en]')) n.push(w.currentNode as Text)
      ;(window as unknown as { __n: Text[] }).__n = n
      return n.map((x) => x.data)
    })
    await p.evaluate((v) => (window as unknown as { __n: Text[] }).__n.forEach((n, i) => (n.data = v[i])), matnlar.map(RU ? ruschasi : toYangiAlifbo))
    if (RU) {
      // ruscha matn uzunroq: joyiga sig‘maganining harfi kichraytiriladi, hech narsa kartadan yoki qo‘shni yozuvdan oshmaydi
      await p.evaluate(() => document.fonts.ready.then(() => null))
      await p.evaluate('globalThis.__name = (f) => f') // esbuild qo‘shadigan yordamchi sahifada yo‘q
      const oshdi = await p.evaluate(() => {
        const x = document.getElementById('x')!
        const K = x.getBoundingClientRect()
        const eni = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
        const sig = (e: HTMLElement, joy: () => boolean) => { let f = parseFloat(getComputedStyle(e).fontSize); const eng = f * 0.62; while (!joy() && f > eng) e.style.fontSize = `${(f -= 0.25)}px` }
        x.querySelectorAll<HTMLElement>('.sb p, .sb h1').forEach((e) => sig(e, () => eni(e).width <= e.parentElement!.getBoundingClientRect().width - 44))
// lavozim nomi va inglizchasi bitta chiziqda: avval inglizchasi 11 pikselgacha, keyin nomning o‘zi kichrayadi
        x.querySelectorAll<HTMLElement>('.lv').forEach((e) => {
          const [b, q] = [e.querySelector<HTMLElement>('b')!, e.querySelector<HTMLElement>('span')!]
          const sigdi = () => eni(b).width + eni(q).width + 18 <= e.getBoundingClientRect().width
          for (const [t, eng] of [[q, 11], [b, 17], [q, 8.5]] as const) for (let f = parseFloat(getComputedStyle(t).fontSize); !sigdi() && f > eng; ) t.style.fontSize = `${(f -= 0.25)}px`
        })
        // ruscha logotip kengroq: sarlavhaga tegmasin
        x.querySelectorAll<HTMLElement>('.logo').forEach((e) => {
          const g = e.getBoundingClientRect()
          const eng = x.querySelector('.sb,.bosh') ? 226 : 232
          if (g.width > eng) { e.style.width = `${eng}px`; e.style.height = 'auto'; e.style.marginTop = `${(g.height * (1 - eng / g.width)) / 2}px` }
        })
        x.querySelectorAll<HTMLElement>('.tash small').forEach((e) => sig(e, () => eni(e).right <= K.right - 74 && eni(e).width <= 304))
        // o‘ngdagi tasma: daraja nomi inglizchasiga tegmasin
        const st = [...x.querySelectorAll<SVGTextElement>('svg text')].filter((e) => e.getBoundingClientRect().left > K.left + 780)
        for (const a of st) for (const c of st) {
          const [fa, fc] = [a, c].map((e) => parseFloat(getComputedStyle(e).fontSize))
          if (fa <= fc) continue
          let f = fa
          const teg = () => { const [p, q] = [a.getBoundingClientRect(), c.getBoundingClientRect()]; return p.top < q.bottom + 10 && q.top < p.bottom + 10 }
          while (teg() && f > 13) { f -= 0.5; a.setAttribute('font-size', String(f)); a.style.fontSize = `${f}px` }
        }
        x.querySelectorAll<HTMLElement>('.bosh h1, .bosh p, .om h2, .om h4, .om h3').forEach((e) => sig(e, () => eni(e).right <= K.right - 84 || (!!e.closest('.om') && eni(e).right <= K.right - 34)))
        x.querySelectorAll<HTMLElement>('.us span').forEach((e) => sig(e, () => eni(e).left >= eni(e.parentElement!.querySelector('b')!).right + 14))
        x.querySelectorAll<HTMLElement>('.f small').forEach((e) => sig(e, () => { const s = x.querySelector('.surat')?.getBoundingClientRect(); const r = eni(e); return !s || r.right < s.left - 6 || r.left >= s.right || r.top >= s.bottom || r.bottom <= s.top }))
        // orqa tomondagi gaplar pastki naqshga tushib ketmasin
        const om = x.querySelector<HTMLElement>('.om')
        if (om) for (let k = 0; k < 16 && [...om.querySelectorAll('p')].some((e) => eni(e).bottom > K.bottom - 104); k++) om.querySelectorAll<HTMLElement>('p').forEach((e) => { const c = getComputedStyle(e); e.style.fontSize = `${parseFloat(c.fontSize) - 0.25}px`; e.style.lineHeight = `${parseFloat(c.lineHeight) - 0.35}px` })
        // tekshiruv: karta chetidan chiqqan yoki ustma-ust tushgan yozuvlar
        const l = [...x.querySelectorAll<HTMLElement>('h1,h2,h3,h4,p,small,b,.lv span,.us span')].filter((e) => e.textContent!.trim() && !e.closest('svg'))
        const y: string[] = []
        for (const e of l) { const r = eni(e); if (r.left < K.left + 8 || r.right > K.right - 8 || r.bottom > K.bottom - 40) y.push(`chet: ${e.textContent!.trim().slice(0, 50)}`) }
        for (const a of l) for (const b of l) { if (a === b || a.contains(b) || b.contains(a)) continue; const [p, q] = [eni(a), eni(b)]; if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 4 && q.top < p.bottom - 4 && a.compareDocumentPosition(b) & 4) y.push(`ustma-ust: ${a.textContent!.trim().slice(0, 30)} / ${b.textContent!.trim().slice(0, 30)}`) }
        return y
      })
      if (!cls.includes('plakat')) oshdi.forEach((t) => sigmadi.add(`${cls}: ${t}`))
    }
    await p.evaluate(() => document.fonts.ready.then(() => null))
  }

  async function chiz(tur: string, d: { k: string }, cls: string, ich: string, namuna = false, p = ekran) {
    if (process.env.FAQAT === 'namuna' && !namuna) return
    await sahifa(p, `${cls} ${namuna ? '' : 'shablon'}`, ich, namuna ? '<i class="nam" style="font-style:normal">NAMUNA</i>' : '')
    const el = p.locator('#x')
    if (p === bosma) {
      await sharp(await el.screenshot({ scale: 'device' })).webp({ quality: 95, effort: 6 }).toFile(path.join(CHIQ, `bosma-${tur}-${d.k}.webp`))
      return
    }
    if (!namuna)
      joy[tur] = await el.evaluate((k) => {
        const K = k.getBoundingClientRect()
        return Object.fromEntries(
          [...k.querySelectorAll<HTMLElement>('[data-v]')].map((e) => {
            const r = e.getBoundingClientRect()
            const c = getComputedStyle(e)
            return [e.dataset.v!, { x: Math.round((r.left - K.left) * 10) / 10, y: Math.round((r.top - K.top) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, fs: parseFloat(c.fontSize), lh: parseFloat(c.lineHeight) || 0 }]
          }),
        )
      })
    const png = await el.screenshot({ scale: tur.endsWith('plakat') ? 'css' : 'device' })
    if (namuna) await sharp(png).resize({ width: 1000 }).webp({ quality: 86, effort: 6 }).toFile(path.join(NAMUNA, `${d.k}.webp`))
    else await sharp(png).webp({ quality: 90, effort: 6 }).toFile(path.join(CHIQ, `${tur}-${d.k}.webp`))
  }

  // “Boshlang‘ich tashkilot” yozuvi o‘rniga qo‘yiladigan bo‘laklar: fon hamma bosqichda bir xil, shuning uchun bitta bosqichdan olinadi
  const YORLIQ = { oquvchi: ['O‘qish joyi', 'Place of study'], ishlaydi: ['Ish joyi', 'Place of work'] }
  const yorliqlar = async () => {
    for (const [k, [uz, en]] of Object.entries(YORLIQ))
      for (const suratli of [true, false]) {
        const tur = suratli ? 'suratli' : 'suratsiz'
        for (const [p, z] of [[ekran, 2], [bosma, 3]] as const) {
          const ich = old(DARAJA[0], suratli).replace(/<small>Boshlang‘ich tashkilot \/ (<br>)?<span lang="en">Primary organisation<\/span>/, `<small>${uz} / $1<span lang="en">${en}</span>`)
          await sahifa(p, `karta ${tur} shablon`, ich)
          const r = await p.evaluate(() => {
            const [q, s] = ['#x', '.tash small'].map((x) => document.querySelector(x)!.getBoundingClientRect())
            return { x: Math.floor(s.left - q.left) - 2, y: Math.floor(s.top - q.top) - 2, w: Math.ceil(s.width) + 8, h: Math.ceil(s.height) + 3 }
          })
          joy.yorliq = { ...joy.yorliq, [tur]: { ...r, fs: 0, lh: 0 } }
          const png = await p.locator('#x').screenshot({ scale: 'device' })
          await sharp(png).extract({ left: r.x * z, top: r.y * z, width: r.w * z, height: r.h * z }).webp({ lossless: true, effort: 6 }).toFile(path.join(CHIQ, `${z === 3 ? 'bosma-' : ''}yorliq-${k}-${tur}.webp`))
        }
      }
  }
  // Yo‘nalish va fakultet nomi uzun bo‘lganda qo‘yiladigan bo‘lak: “Guvohnoma raqami” yozuvi bir qator pastda, o‘z o‘rni bo‘sh
  const raqamPast = async () => {
    for (const [p, z] of [[ekran, 2], [bosma, 3]] as const) {
      await sahifa(p, 'karta rahbar shablon', rahbarOld(LAVOZIM[1]), '<style>.u2 .f+.f{margin-top:49px}</style>')
      const y = await p.evaluate(() => document.querySelector('.u2 [data-v=raqam]')!.getBoundingClientRect().top - document.querySelector('#x')!.getBoundingClientRect().top)
      const r = { x: 318, y: 246, w: 270, h: 72 }
      joy.raqampast = { raqam: { x: 322, y, w: 0, h: 25, fs: 22.5, lh: 25 }, bolak: { ...r, fs: 0, lh: 0 } }
      const png = await p.locator('#x').screenshot({ scale: 'device' })
      await sharp(png).extract({ left: r.x * z, top: r.y * z, width: r.w * z, height: r.h * z }).webp({ lossless: true, effort: 6 }).toFile(path.join(CHIQ, `${z === 3 ? 'bosma-' : ''}raqampast-rahbar.webp`))
    }
  }
  if (process.env.FAQAT === 'raqampast') {
    Object.assign(joy, JSON.parse(fs.readFileSync(path.join(CHIQ, 'joy.json'), 'utf8')))
    await raqamPast()
    fs.writeFileSync(path.join(CHIQ, 'joy.json'), `${JSON.stringify(joy, null, 1)}\n`)
    await b.close()
    return
  }
  // faqat stori plakatlari: TIL=ru FAQAT=plakat
  if (process.env.FAQAT === 'plakat') {
    Object.assign(joy, JSON.parse(fs.readFileSync(path.join(CHIQ, 'joy.json'), 'utf8')))
    for (const d of DARAJA) await chiz('plakat', d, 'plakat', plakat(d))
    for (const d of LAVOZIM) await chiz('rahbarplakat', d, 'plakat rp', rahbarPlakat(d))
    for (const d of VOLONTYOR) await chiz('volplakat', d, 'plakat vp', volPlakat(d))
    fs.writeFileSync(path.join(CHIQ, 'joy.json'), `${JSON.stringify(joy, null, 1)}\n`)
    if (RU) console.log('tarjimasi yo‘q:', [...yetishmaydi])
    await b.close()
    return
  }
  if (process.env.FAQAT === 'yorliq') {
    Object.assign(joy, JSON.parse(fs.readFileSync(path.join(CHIQ, 'joy.json'), 'utf8')))
    await yorliqlar()
    fs.writeFileSync(path.join(CHIQ, 'joy.json'), `${JSON.stringify(joy, null, 1)}\n`)
    await b.close()
    return
  }

  const volontyorlar = async () => {
    for (const d of VOLONTYOR) {
      for (const p of [ekran, bosma]) {
        await chiz('vol', d, 'karta suratli vol', volOld(d), false, p)
        await chiz('volorqa', d, 'karta orqa volorqa', volOrqa(d), false, p)
      }
      await chiz('volplakat', d, 'plakat vp', volPlakat(d))
      await chiz('namuna', { k: `vol-${d.k}` }, 'karta suratli vol', volOld(d), true)
    }
  }
  if (process.env.FAQAT === 'volontyor') {
    Object.assign(joy, JSON.parse(fs.readFileSync(path.join(CHIQ, 'joy.json'), 'utf8')))
    await volontyorlar()
    fs.writeFileSync(path.join(CHIQ, 'joy.json'), `${JSON.stringify(joy, null, 1)}\n`)
    await b.close()
    return
  }

  const rahbarlar = async (l: Lavozim[]) => {
    for (const d of l) {
      for (const p of [ekran, bosma]) {
        await chiz('rahbar', d, 'karta rahbar', rahbarOld(d), false, p)
        await chiz('rahbarorqa', d, 'karta rahbarorqa', rahbarOrqa(d), false, p)
      }
      await chiz('rahbarplakat', d, 'plakat rp', rahbarPlakat(d))
      await chiz('namuna', d, 'karta rahbar', rahbarOld(d), true)
    }
  }
  // bitta faoliyat turi: masalan, FAQAT=fakyonalish
  const bitta = LAVOZIM.filter((d) => d.k === process.env.FAQAT)
  if (bitta.length) {
    await rahbarlar(bitta) // joylashuv hamma turda bir xil: joy.json o‘zgarmaydi
    await b.close()
    return
  }

  for (const d of DARAJA) {
    await chiz('suratli', d, 'karta suratli', old(d, true))
    await chiz('suratsiz', d, 'karta suratsiz', old(d, false))
    await chiz('orqa', d, 'karta orqa', orqa(d))
    await chiz('suratli', d, 'karta suratli', old(d, true), false, bosma)
    await chiz('suratsiz', d, 'karta suratsiz', old(d, false), false, bosma)
    await chiz('orqa', d, 'karta orqa', orqa(d), false, bosma)
    await chiz('plakat', d, 'plakat', plakat(d))
    await chiz('namuna', d, 'karta suratli', old(d, true), true)
  }
  await rahbarlar(LAVOZIM)
  await volontyorlar()
  if (process.env.FAQAT !== 'namuna') {
    await yorliqlar()
    await raqamPast()
  }
  if (RU) console.log('tarjimasi yo‘q:', [...yetishmaydi], 'sig‘magan:', [...sigmadi])
  if (process.env.FAQAT !== 'namuna') fs.writeFileSync(path.join(CHIQ, 'joy.json'), `${JSON.stringify(joy, null, 1)}\n`)
  await b.close()
}

void main()
