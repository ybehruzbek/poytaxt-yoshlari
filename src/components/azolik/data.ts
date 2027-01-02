/**
 * “Aʼzo böliş” sahifasi mazmuni — Özbekiston yoşlar ittifoqi Ustavining IV bobi (“Ittifoqqa aʼzolik”) asosida.
 * `band` — Ustavdagi band raqami (Ustav sahifasidagi #band-4.2 kabi havolaga ulanadi).
 */

/** Aʼzolik şartlari (4.2, 4.3-bandlar) */
export const CONDITIONS = [
  { k: '14–30', t: 'Yosh', d: '14 yoshga to‘lgan va 30 yoshdan oshmagan shaxslar a’zo bo‘lishi mumkin. Saylanadigan organlarga saylanganlarga yuqori yosh chegarasi qo‘llanilmaydi.', band: '4.2' },
  {
    k: 'Fuqarolik',
    t: 'Maqom',
    d: 'O‘zbekiston Respublikasi fuqarolari, shuningdek O‘zbekistonda muntazam yashab kelayotgan fuqaroligi bo‘lmagan shaxslar.',
    band: '4.2',
  },
  { k: 'Ustav', t: 'Istak', d: 'Ittifoq maqsadini qo‘llab-quvvatlash istagini bildirish.', band: '4.2' },
]

/** A’zo bo‘lish tartibi (4.1, 4.4-bandlar) */
export const STEPS = [
  { band: '4.1', t: 'Ariza yuboriladi', d: 'Saytda onlayn ariza to‘ldiriladi va Telegram hisobi tasdiqlanadi.' },
  { band: '', t: 'Guvohnoma beriladi', d: 'Ariza qabul qilingach, a’zolik guvohnomasi shaxsiy sahifada ochiladi va Telegramga yuboriladi. Guvohnoma olgan shaxs Ittifoqning to‘liq a’zosi hisoblanadi.' },
  { band: '', t: 'Bosqich oshiriladi', d: 'Shartini bajargan a’zoga Kengash Faol, Tashabbuskor va Peshqadam bosqichlariga arizani ochadi. Bosqich Kengash qarori bilan beriladi.' },
]

/** Onlayn ariza yuborilgaç: keyingi bosqiçlar */
export const AFTER = [
  'Ariza qabul qilingach, a’zolik guvohnomasi beriladi. Ma’lumotlarni qo‘shimcha tekshirish zarur bo‘lsa, natija Telegram orqali ma’lum qilinadi.',
  'Guvohnoma olgan shaxs Ittifoqning to‘liq a’zosi hisoblanadi.',
  'Keyingi bosqichlar (Faol, Tashabbuskor, Peshqadam) shartini bajargan a’zoga Kengash arizani ochadi. Bosqich Kengash qarori bilan beriladi.',
]
