/**
 * Server amalini (server action) xavfsiz çaqiriş: aloqa uzilsa, sayt qayta joylanayotgan bölsa yoki
 * javob kelmasa — xato sahifani buzmaydi, foydalanuvçiga xabar qaytadi, forma maʼlumotlari saqlanib qoladi.
 */
export const NET_ERR = 'Aloqa uzildi. Kiritilgan ma’lumotlar saqlangan, iltimos, qayta yuboring.'

export const ESKI_OYNA = 'Sayt shu orada yangilandi. Yozganlaringizni nusxalab oling, sahifani yangilang va qaytadan yuboring.'

export async function safeCall<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    const matn = err instanceof Error ? err.message : String(err)
    console.error('[server amali]', matn)
    // sayt yangilangan, bu oynadagi kod esa eski: qayta yuborish yordam bermaydi
    if (/server action/i.test(matn) && /not found|find/i.test(matn) && fallback && typeof fallback === 'object') {
      const x = fallback as Record<string, unknown>
      for (const k of ['message', 'xato']) if (typeof x[k] === 'string') return { ...x, [k]: ESKI_OYNA } as T
    }
    return fallback
  }
}
