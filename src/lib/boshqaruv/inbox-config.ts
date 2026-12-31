/**
 * Kiruvçi xabarlar (murojaat, aʼzolik va volontyorlik arizalari, matn xatolari) — bitta mexanizm uçun sozlamalar.
 * Server va brauzer ikkalasi işlatadi (bu faylda maxfiy narsa yöq).
 */
export type InboxSlug = 'appeals' | 'memberships' | 'officers' | 'level-requests' | 'volunteers' | 'achievements' | 'text-errors'
export type Tone = 'orange' | 'blue' | 'green' | 'pink' | 'yellow' | 'brown'
export type StatusOpt = { v: string; t: string; tone: Tone; done?: boolean }

export type InboxKind = {
  slug: InboxSlug
  path: string // /boshqaruv/kiruvchi/{path}
  t: string // menyu va sarlavha
  one: string // bitta yozuv nomi
  statuses: StatusOpt[]
  searchHint: string
}

export const INBOX: InboxKind[] = [
  {
    slug: 'appeals',
    path: 'murojaatlar',
    t: 'Murojaatlar',
    one: 'Murojaat',
    searchHint: 'Ism, telefon yoki matn bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Yangi', tone: 'orange' },
      { v: 'jarayonda', t: 'Ko‘rib chiqilmoqda', tone: 'blue' },
      { v: 'yopildi', t: 'Yopildi', tone: 'green', done: true },
    ],
  },
  {
    slug: 'memberships',
    path: 'azolik',
    t: 'A’zolik arizalari',
    one: 'A’zolik arizasi',
    searchHint: 'Ism, telefon, o‘qish joyi yoki guvohnoma raqami bo‘yicha qidirish',
    statuses: [
      // 2026-yil 24-dekabrgacha eski shaklda berilgan, guvohnomasiz arizalar: navbatga kirmaydi (inbox.ts, kutSharti)
      { v: 'yangi', t: 'Eski shakldagi ariza', tone: 'brown' },
      { v: 'takror', t: 'Takroriy', tone: 'yellow' },
      { v: 'tekshir', t: 'Tekshirish kerak', tone: 'yellow' },
      { v: 'yuborildi', t: 'Boshlang‘ich tashkilotga yuborildi', tone: 'blue' },
      { v: 'qabul', t: 'Qabul qilindi', tone: 'green', done: true },
      { v: 'rad', t: 'Rad etildi', tone: 'pink', done: true },
    ],
  },
  {
    slug: 'officers',
    path: 'yetakchilar',
    t: 'Yetakchi va koordinatorlar',
    one: 'Guvohnoma arizasi',
    searchHint: 'Ism, telefon, OTT yoki guvohnoma raqami bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Tasdiq kutmoqda', tone: 'orange' },
      { v: 'tavsiya', t: 'OTT yetakchisida', tone: 'blue' },
      { v: 'qabul', t: 'Berilgan', tone: 'green', done: true },
      { v: 'rad', t: 'Rad etilgan', tone: 'pink', done: true },
    ],
  },
  {
    slug: 'level-requests',
    path: 'bosqichlar',
    t: 'Bosqich arizalari',
    one: 'Bosqich arizasi',
    searchHint: 'Ism, o‘qish joyi yoki matn bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Qaror kutmoqda', tone: 'orange' },
      { v: 'tavsiya', t: 'OTT yetakchisida', tone: 'blue' },
      { v: 'anketa', t: 'Anketa kutilmoqda', tone: 'yellow' },
      { v: 'qabul', t: 'Berilgan', tone: 'green', done: true },
      { v: 'rad', t: 'Rad etilgan', tone: 'pink', done: true },
    ],
  },
  {
    slug: 'volunteers',
    path: 'volontyorlik',
    t: 'Volontyorlik arizalari',
    one: 'Volontyorlik arizasi',
    searchHint: 'Ism, telefon yoki yo‘nalish bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Yangi', tone: 'orange' },
      { v: 'takror', t: 'Takroriy', tone: 'yellow' },
      { v: 'suhbat', t: 'Suhbatga taklif qilindi', tone: 'blue' },
      { v: 'qabul', t: 'Ro‘yxatga kiritildi', tone: 'green', done: true },
      { v: 'rad', t: 'Rad etildi', tone: 'pink', done: true },
    ],
  },
  {
    slug: 'achievements',
    path: 'yutuqlar',
    t: 'Yutuqlar',
    one: 'Yutuq',
    searchHint: 'Ism yoki yutuq nomi bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Tekshirish kerak', tone: 'orange' },
      { v: 'qabul', t: 'Tasdiqlandi', tone: 'green', done: true },
      { v: 'rad', t: 'Tasdiqlanmadi', tone: 'pink', done: true },
      { v: 'ozi', t: 'Hujjatsiz', tone: 'blue', done: true },
    ],
  },
  {
    slug: 'text-errors',
    path: 'matn-xatolari',
    t: 'Matn xatolari',
    one: 'Matndagi xato',
    searchHint: 'Matn yoki sahifa bo‘yicha qidirish',
    statuses: [
      { v: 'yangi', t: 'Yangi', tone: 'orange' },
      { v: 'tuzatildi', t: 'Tuzatildi', tone: 'green', done: true },
      { v: 'rad', t: 'Xato emas', tone: 'brown', done: true },
    ],
  },
]

export const kindByPath = (p: string) => INBOX.find((k) => k.path === p)
export const kindBySlug = (s: string) => INBOX.find((k) => k.slug === s)
export const inboxHref = (slug: InboxSlug, id?: number | string) => {
  const k = kindBySlug(slug)!
  return `/boshqaruv/kiruvchi/${k.path}${id ? `?id=${id}` : ''}`
}

export const APPEAL_TYPE: Record<string, { t: string; tone: Tone }> = {
  ariza: { t: 'Ariza', tone: 'orange' },
  taklif: { t: 'Taklif', tone: 'blue' },
  shikoyat: { t: 'Shikoyat', tone: 'pink' },
}
