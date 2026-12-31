import type { Kimga } from './bayramlar'

/** Tayyor bayramlar: bosilganda nomi, kunlari va matni o‘zi to‘ladi. `kun` bo‘lmasa, sanasi har yili alohida e’lon qilinadi */
export type TayyorBayram = { k: string; t: string; kun: string | null; davom: number; kimga: Kimga; matn: string }
const STORI = '\n\nTabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.'
const L: [k: string, t: string, kun: string | null, matn: string, davom?: number, kimga?: Kimga][] = [
  ['vatan', 'Vatan himoyachilari kuni', '01-14', 'Vatan himoyachilari kuningiz muborak bo‘lsin!'],
  ['mart8', 'Xalqaro xotin-qizlar kuni', '03-08', 'Xalqaro xotin-qizlar kuningiz muborak bo‘lsin!', 1, 'ayol'],
  ['navroz', 'Navro‘z', '03-21', 'Navro‘z bayramingiz muborak bo‘lsin!'],
  ['ramazon', 'Ramazon hayiti', null, 'Ramazon hayitingiz muborak bo‘lsin!'],
  ['xotira', 'Xotira va qadrlash kuni', '05-09', 'Xotira va qadrlash kuni munosabati bilan samimiy tilaklarimizni qabul qiling!', 1],
  ['qurbon', 'Qurbon hayiti', null, 'Qurbon hayitingiz muborak bo‘lsin!'],
  ['yoshlar', 'Yoshlar kuni', '06-30', 'Yoshlar kuningiz muborak bo‘lsin!'],
  ['mustaqillik', 'Mustaqillik kuni', '09-01', 'Mustaqillik bayramingiz muborak bo‘lsin!'],
  ['ustoz', 'O‘qituvchi va murabbiylar kuni', '10-01', 'O‘qituvchi va murabbiylar kuni muborak bo‘lsin!', 1],
  ['til', 'O‘zbek tili bayrami', '10-21', 'O‘zbek tili bayrami kuningiz muborak bo‘lsin!', 1],
  ['konstitutsiya', 'Konstitutsiya kuni', '12-08', 'Konstitutsiya kuningiz muborak bo‘lsin!', 1],
  ['yangiyil', 'Yangi yil', '12-31', 'Yangi yilingiz muborak bo‘lsin!', 5],
]
export const TAYYOR: readonly TayyorBayram[] = L.map(([k, t, kun, matn, davom = 3, kimga = 'hamma']) => ({ k, t, kun, davom, kimga, matn: matn + STORI }))

const qosh = (kun: string, n: number) => new Date(Date.parse(kun) + n * 86_400_000).toISOString().slice(0, 10)
/** Bugundan keyingi eng yaqin sanasi. Yangi yil nomida keladigan yil yoziladi */
export function tayyorTol(x: TayyorBayram, bugun: string): { t: string; dan: string; gacha: string; izoh: string; kimga: Kimga } {
  const yil = Number(bugun.slice(0, 4))
  if (!x.kun) return { t: x.t, dan: '', gacha: '', izoh: x.matn, kimga: x.kimga }
  // yangi yil tabrigi 31-dekabrdan yanvarning birinchi kunlarigacha: yil boshida ham o‘sha bayram ochiq turadi
  const otgan = `${yil - 1}-${x.kun}`
  let dan = qosh(otgan, x.davom) >= bugun ? otgan : `${yil}-${x.kun}`
  if (qosh(dan, x.davom) < bugun) dan = `${yil + 1}-${x.kun}`
  return { t: `${x.t}, ${Number(dan.slice(0, 4)) + (x.k === 'yangiyil' ? 1 : 0)}`, dan: dan < bugun ? bugun : dan, gacha: qosh(dan, x.davom), izoh: x.matn, kimga: x.kimga }
}
/** Eng yaqini birinchi; sanasi har yili e’lon qilinadiganlari oxirida */
export const yaqinlari = (bugun: string) => [...TAYYOR].sort((a, b) => (tayyorTol(a, bugun).dan || '9999').localeCompare(tayyorTol(b, bugun).dan || '9999'))
