type Kontakt = { phone_number: string; user_id?: number }

/**
 * “Telefon raqamimni yuborish” tugmasi orqali kelgan kontakt: faqat yuborgan odamning o‘ziniki qabul qilinadi
 * (boshqa odamning kontaktida user_id boshqa yoki yo‘q). Shakli arizalardagidek: +998901234567.
 */
export function oziningRaqami(k: Kontakt, kimdan: number): string | null {
  if (k.user_id !== kimdan) return null
  const d = k.phone_number.replace(/\D/g, '')
  return d.length >= 7 && d.length <= 15 ? `+${d}` : null
}

/** Odam tugmani bosish o‘rniga raqamni qo‘lda yozgan */
export const raqamYozilgan = (t: string) => /^\+?[\d\s()-]{7,22}$/.test(t.trim()) && t.replace(/\D/g, '').length >= 7
