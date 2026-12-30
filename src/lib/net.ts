/**
 * Server amalini (server action) xavfsiz çaqiriş: aloqa uzilsa, sayt qayta joylanayotgan bölsa yoki
 * javob kelmasa — xato sahifani buzmaydi, foydalanuvçiga xabar qaytadi, forma maʼlumotlari saqlanib qoladi.
 */
export const NET_ERR = 'Aloqa uzildi. Kiritilgan ma’lumotlar saqlangan, iltimos, qayta yuboring.'

export const ESKI_OYNA = 'Sayt shu orada yangilandi. Yozganlaringizni nusxalab oling, sahifani yangilang va qaytadan yuboring.'
/** Eskirgan sahifa haqidagi oynani ochadigan hodisa (components/site/EskiOyna.tsx) */
export const ESKI_BELGI = 'sayt:yangilandi'

const MB = 1024 * 1024
export const HAJM_XATO = 'Fayllarning umumiy hajmi 10 MB dan oshmasin. Kichikroq fayl tanlang yoki ularni kamaytiring.'

/**
 * Yuborishdan oldin: 3 MB dan katta suratlar brauzerning o‘zida kichraytiriladi. Fayllar jami 10 MB dan oshsa — false:
 * server bunday so‘rovni oxirigacha o‘qimaydi (next.config.ts, proxyClientMaxBodySize) va sababi noma’lum xato chiqardi.
 */
async function hajmMosla(fd: FormData) {
  let jami = 0
  for (const nom of new Set(fd.keys())) {
    const l = fd.getAll(nom)
    if (!l.some((x) => x instanceof File && x.size > 0)) continue
    fd.delete(nom)
    for (const x of l) {
      const katta = x instanceof File && x.size > 3 * MB && x.type.startsWith('image/')
      const y = katta ? await (await import('@/lib/boshqaruv/siqish')).siqish(x).catch(() => x) : x
      if (y instanceof File) jami += y.size
      fd.append(nom, y)
    }
  }
  return jami <= 10 * MB
}

/** `fd` berilsa, undagi fayllar hajmi avval chegaraga moslanadi */
export async function safeCall<T>(fn: () => Promise<T>, fallback: T, fd?: FormData): Promise<T> {
  try {
    if (fd && !(await hajmMosla(fd))) return { ...fallback, message: HAJM_XATO }
    return await fn()
  } catch (err) {
    const matn = err instanceof Error ? err.message : String(err)
    console.error('[server amali]', matn)
    // sayt yangilangan, bu oynadagi kod esa eski: qayta yuborish yordam bermaydi
    const eski = /server action/i.test(matn) && /not found|find/i.test(matn)
    if (eski && typeof window !== 'undefined') window.dispatchEvent(new Event(ESKI_BELGI))
    if (eski && fallback && typeof fallback === 'object') {
      const x = fallback as Record<string, unknown>
      for (const k of ['message', 'xato']) if (typeof x[k] === 'string') return { ...x, [k]: ESKI_OYNA } as T
    }
    return fallback
  }
}
