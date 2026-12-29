import { toJoriyAlifbo } from './alifbo'
import type { Jins } from './shaxs'

/** Ismning yozilishi: bosh harflar va otasining ismi qo‘shimchasi. Brauzerda (ko‘rinish) ham, serverda ham ishlaydi. */

const QOSHIMCHA = new Set(['o‘g‘li', 'qizi', 'uli', 'oglu', 'al', 'bin'])
const bosh = (x: string) => x.toLocaleLowerCase('uz').replace(/(^|-)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('uz'))

/** “SHOMA’RUF”, “aliyev” → “Shoma’ruf”, “Aliyev”. Bosh va kichik harfi aralash so‘zga (“McDonald”) tegilmaydi */
export const ismShakli = (s: string) =>
  s
    .split(' ')
    .map((x) => {
      const k = x.toLocaleLowerCase('uz')
      if (QOSHIMCHA.has(k)) return k
      return x === k || (x.length > 1 && x === x.toLocaleUpperCase('uz')) ? bosh(x) : x
    })
    .join(' ')

const A = "['\u2018\u2019\u02BB\u02BC`´]?"
const OGLI = `[ou]${A}\\s?[gq]${A}\\s?(?:h?li|il)`
const QIZI = '[qk]iz[iy]?'
const AJRATILGAN = new RegExp(`(?:^|[\\s-]+)(?:(${OGLI})|(${QIZI}))\\.?$`, 'iu')
const QOSHILGAN = new RegExp(`(?<=\\p{L}{3})(?:([ou]${A}[gq]${A}li)|([qk]izi))$`, 'iu')
const RUSCHA = /(?:(ovich|evich|ich)|(ovna|evna|ichna))$/i
/** qoraqalpoq va ozarbayjoncha shakllar o‘z holicha qoladi */
const OZGACHA = /\s(uli|oglu)$/i

/** Shakllardagi namuna: qaysi maydonga nima yozilishi ko‘rinib tursin. Jinsi ma’lum bo‘lsa, shunga mos */
export const ismNamuna = (j: Jins | null) =>
  j === 'ayol'
    ? { lastName: 'Masalan: Aliyeva', firstName: 'Masalan: Lola', patronymic: 'Masalan: Anvar qizi' }
    : { lastName: 'Masalan: Aliyev', firstName: 'Masalan: Vali', patronymic: 'Masalan: Anvar o‘g‘li' }
export const OTA_IZOH = 'Otangizning ismini “o‘g‘li” yoki “qizi” bilan yozing, masalan: “Anvar o‘g‘li” yoki “Anvar qizi”. Hujjatingizda “Karimovich” yoki “Karimovna” shaklida bo‘lsa, shunday yozing.'

export type OtaIsmi = { nom: string; xato?: string }

/**
 * Otasining ismi guvohnomada qanday yoziladi: “Karim”, “karim ogli”, “KARIM O‘G‘LI” → “Karim o‘g‘li” (yoki “qizi”).
 * Yozilgan qo‘shimcha avval olib tashlanadi, keyin jinsiga qarab bir marta qo‘shiladi. “Karimovich” o‘zgarmaydi.
 */
export function otaIsmi(xom: string, jins: Jins | null): OtaIsmi {
  let s = toJoriyAlifbo(xom.trim().replace(/\s+/g, ' '))
  let yozilgan: Jins | null = null
  for (let i = 0; i < 3; i++) {
    const m = AJRATILGAN.exec(s) ?? QOSHILGAN.exec(s)
    if (!m) break
    yozilgan ??= m[1] ? 'erkak' : 'ayol'
    s = s.slice(0, m.index).trim()
  }
  if (s.length < 2) return { nom: '', xato: 'Otangizning ismini kiriting.' }
  s = ismShakli(s)
  const rus = !yozilgan && s.length > 5 ? RUSCHA.exec(s) : null
  if (rus) yozilgan = rus[1] ? 'erkak' : 'ayol'
  if (!yozilgan && s.length > 4 && /[oe]va?$/i.test(s)) return { nom: s, xato: 'Bu maydonga familiya emas, otangizning ismi yoziladi.' }
  if (yozilgan && jins && yozilgan !== jins) return { nom: s, xato: 'Otangizning ismi tanlangan jinsga mos emas. Ikkalasini tekshiring.' }
  const j = yozilgan ?? jins
  return { nom: rus || OZGACHA.test(s) || !j ? s : `${s} ${j === 'erkak' ? 'o‘g‘li' : 'qizi'}` }
}

/** Ikki so‘z orasidagi harf farqi (Levenshteyn): “Hayitmurodva” va “Hayitmurodova” — 1 */
function harfFarqi(a: string, b: string): number {
  let q = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const y = [i]
    for (let j = 1; j <= b.length; j++) y[j] = Math.min(q[j] + 1, y[j - 1] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    q = y
  }
  return q[b.length]
}
type Fio = { lastName: string; firstName: string; patronymic?: string | null }
/** Ismdagi o‘zgarish imlo tuzatishimi yoki boshqa odammi: har bir qismida ko‘pi bilan ikki harf farq qiladi. Bo‘sh otasining ismi to‘ldirilishi ham mumkin */
export function imloTuzatishi(eski: Fio, yangi: Fio): boolean {
  const t = (s?: string | null) => toJoriyAlifbo(s ?? '').toLocaleLowerCase('uz').replace(new RegExp(`(?:${OGLI}|${QIZI})$`, 'iu'), '').replace(/[^\p{L}]/gu, '')
  const yaqin = (a?: string | null, b?: string | null) => harfFarqi(t(a), t(b)) <= Math.min(2, Math.floor(t(a).length / 3))
  return yaqin(eski.lastName, yangi.lastName) && yaqin(eski.firstName, yangi.firstName) && (!t(eski.patronymic) || yaqin(eski.patronymic, yangi.patronymic))
}

/** Ism va familiya o‘rni almashganmi: “Aliyev” ism maydonida, familiya maydonida esa familiyaga o‘xshamagan so‘z */
export const ornAlmashgan = (familiya: string, ism: string) => /\p{L}{3}[oe]va?$/iu.test(ism) && !/[oe]va?$/i.test(familiya)

/** To‘liq ism bir xil ko‘rinishda: “MAMASAIDOVA MADINA Boymurodovna” → “Mamasaidova Madina Boymurodovna”, qo‘shimchalar kichik harfda. Faqat harf kattaligi o‘zgaradi */
export const fioShakli = (s: string) =>
  ismShakli(s)
    .split(' ')
    .map((x, i) => (i > 0 && new RegExp(`^(?:[ou]${A}g${A}li|[qk]izi)$`, 'iu').test(x) ? x.toLocaleLowerCase('uz') : x))
    .join(' ')
