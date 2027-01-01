/**
 * Panelga kirishdagi xato urinishlar hisobi: bitta pochta uchun bir sutkada.
 *   - bitta manzil ko‘pi bilan 20 marta xato qiladi, keyin shu hisob uchun faqat o‘sha manzil yopiladi: bitta begona odam xodimni to‘sa olmaydi;
 *   - ko‘p manzildan jami 200 ta xato bo‘lsa, hisob notanish manzillarga yopiladi. Shu server ishga tushgandan beri muvaffaqiyatli
 *     kirilgan manzilga va bot orqali kirishga bu to‘siq tegmaydi.
 * Bazada yo‘q pochta ham xuddi shunday sanaladi: javobdan pochta borligini bilib bo‘lmaydi. Lekin ular alohida, joyi cheklangan
 * ro‘yxatda turadi: soxta pochtalar qancha ko‘p yuborilsa ham, haqiqiy hisobning sanog‘i o‘chmaydi. Hisob xotirada turadi.
 */
const KUN = 24 * 3600_000
const MANZIL = 20
const JAMI = 200
const SOXTA_KOPI = 5_000
type Hisob = { boshi: number; jami: number; manzil: Map<string, number> }
const haqiqiy = new Map<string, Hisob>() // xodimlar soni bilan cheklangan
const soxta = new Map<string, Hisob>()
const tanish = new Map<string, Set<string>>()

const ol = (pochta: string, xodim: boolean): Hisob => {
  const hisoblar = xodim ? haqiqiy : soxta
  const bor = hisoblar.get(pochta)
  if (bor && Date.now() - bor.boshi < KUN) return bor
  hisoblar.delete(pochta)
  if (!xodim && soxta.size >= SOXTA_KOPI) soxta.delete(soxta.keys().next().value as string)
  const yangi = { boshi: Date.now(), jami: 0, manzil: new Map<string, number>() }
  hisoblar.set(pochta, yangi)
  return yangi
}

/** Urinish parol tekshirilishidan OLDIN sanaladi: bir vaqtda yuborilgan so‘rovlar chegaradan o‘tib ketmasin */
export function urinish(pochta: string, ip: string, xodim: boolean): boolean {
  const h = ol(pochta, xodim)
  const n = h.manzil.get(ip) ?? 0
  if (n >= MANZIL || (h.jami >= JAMI && !tanish.get(pochta)?.has(ip))) return false
  h.manzil.set(ip, n + 1)
  h.jami++
  if (xodim && h.jami === JAMI) console.warn('[kirish] bitta xodim hisobiga bir sutkada 200 ta xato urinish: notanish manzillarga yopildi')
  return true
}

/** To‘g‘ri kirildi: shu manzilning xatolari o‘chadi va u tanish bo‘ladi. Boshqa manzillarning xatolari sanog‘ida qoladi */
export function kirildi(pochta: string, ip: string): void {
  const h = ol(pochta, true)
  h.jami -= h.manzil.get(ip) ?? 0
  h.manzil.delete(ip)
  tanish.set(pochta, (tanish.get(pochta) ?? new Set()).add(ip))
}

/**
 * Kirish so‘rovi bir marta shu yerda o‘qiladi va Payload’ga qayta yozilgan JSON beriladi: sanalgan pochta bilan tekshiriladigan pochta
 * doim bitta. Panel JSON, eski panel (/admin) bitta `_payload` maydonli shakl yuboradi; boshqa ko‘rinish qabul qilinmaydi (null).
 */
export async function kirishSorovi(req: Request): Promise<{ pochta: string; req: Request } | null> {
  try {
    const tur = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    let d: { email?: unknown; password?: unknown } | null
    if (tur === 'application/json') d = await req.json()
    else if (tur === 'multipart/form-data') {
      const l = [...(await req.formData())]
      if (l.length !== 1 || l[0][0] !== '_payload' || typeof l[0][1] !== 'string') return null
      d = JSON.parse(l[0][1])
    } else return null
    if (typeof d?.email !== 'string' || typeof d.password !== 'string' || d.email.length > 200) return null
    const pochta = d.email.toLowerCase().trim()
    const h = new Headers(req.headers)
    for (const k of ['content-length', 'transfer-encoding', 'content-encoding']) h.delete(k)
    h.set('content-type', 'application/json')
    return { pochta, req: new Request(req.url, { method: 'POST', headers: h, body: JSON.stringify({ email: pochta, password: d.password }) }) }
  } catch {
    return null
  }
}
