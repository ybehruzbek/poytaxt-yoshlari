import { unstable_isUnrecognizedActionError } from 'next/navigation'

/** Aloqa uzildi: qayta bosish yordam beradi */
export const UZILDI = 'Aloqa uzildi. Yozganlaringiz sahifada turibdi, qayta urinib ko‘ring.'
/** Deploydan oldin ochilgan oyna: qayta bosish yordam bermaydi, sahifani yangilash kerak */
export const YANGILANDI = 'Sayt yangilandi, bu oyna eskirgan. Yozgan matningizni nusxalab oling va sahifani yangilang.'

export type Rad = { ok: false; message: string }

/** Server amali tashlagan xatoni xodimga tushunarli javobga aylantiradi: `.catch(xato)` */
export const xato = (e: unknown): Rad => {
  console.error('[server amali]', e instanceof Error ? e.message : e)
  return { ok: false, message: unstable_isUnrecognizedActionError(e) ? YANGILANDI : UZILDI }
}

/** Eskirgan oyna haqidagi yozuvni o‘qib, matnni nusxalashga vaqt kerak: u uzoqroq turadi */
export const xabarMuddati = (t: string, odatda = 3500) => (t === YANGILANDI ? 20000 : odatda)

/** Sahifa boshiga: kompyuterda ish maydonining o‘zi, telefonda butun oyna aylanadi */
export const yuqoriga = () => {
  document.querySelector('.main')?.scrollTo({ top: 0 })
  window.scrollTo({ top: 0 })
}
