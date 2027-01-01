/**
 * Panelga kirishdagi xato urinishlar hisobi: bitta pochta uchun bir sutkada.
 *   - bitta manzil ko‘pi bilan 20 marta xato qiladi, keyin shu hisob uchun faqat o‘sha manzil yopiladi: bitta begona odam xodimni to‘sa olmaydi;
 *   - ko‘p manzildan jami 200 ta xato bo‘lsa, hisob notanish manzillarga yopiladi. Shu server ishga tushgandan beri muvaffaqiyatli
 *     kirilgan manzilga va bot orqali kirishga bu to‘siq tegmaydi.
 * Bazada yo‘q pochta ham xuddi shunday sanaladi: javobdan pochta borligini bilib bo‘lmaydi. Hisob xotirada turadi.
 */
const KUN = 24 * 3600_000
const MANZIL = 20
const JAMI = 200
const ENG_KOP = 5_000
type Hisob = { boshi: number; jami: number; manzil: Map<string, number> }
const hisoblar = new Map<string, Hisob>()
const tanish = new Map<string, Set<string>>()

const ol = (pochta: string): Hisob => {
  const bor = hisoblar.get(pochta)
  if (bor && Date.now() - bor.boshi < KUN) return bor
  hisoblar.delete(pochta)
  // joy tugasa, eng kam xatoli yozuv chiqadi: soxta pochtalar bilan haqiqiy hisobning sanog‘ini siqib chiqarib bo‘lmasin
  if (hisoblar.size >= ENG_KOP) hisoblar.delete([...hisoblar].reduce((a, b) => (b[1].jami < a[1].jami ? b : a))[0])
  const yangi = { boshi: Date.now(), jami: 0, manzil: new Map<string, number>() }
  hisoblar.set(pochta, yangi)
  return yangi
}

/** Urinish parol tekshirilishidan OLDIN sanaladi: bir vaqtda yuborilgan so‘rovlar chegaradan o‘tib ketmasin */
export function urinish(pochta: string, ip: string): boolean {
  const h = ol(pochta)
  const n = h.manzil.get(ip) ?? 0
  if (n >= MANZIL || (h.jami >= JAMI && !tanish.get(pochta)?.has(ip))) return false
  h.manzil.set(ip, n + 1)
  h.jami++
  if (h.jami === JAMI) console.warn('[kirish] bitta xodim hisobiga bir sutkada 200 ta xato urinish: notanish manzillarga yopildi')
  return true
}

/** To‘g‘ri kirildi: shu manzilning xatolari o‘chadi va u tanish bo‘ladi. Boshqa manzillarning xatolari sanog‘ida qoladi */
export function kirildi(pochta: string, ip: string): void {
  const h = ol(pochta)
  h.jami -= h.manzil.get(ip) ?? 0
  h.manzil.delete(ip)
  tanish.set(pochta, (tanish.get(pochta) ?? new Set()).add(ip))
}

/** So‘rovdagi pochta: panel JSON, eski panel esa shakl ko‘rinishida yuboradi. O‘qib bo‘lmasa — bo‘sh, ular birga sanaladi */
export async function kirishPochtasi(req: Request): Promise<string> {
  try {
    const r = req.clone()
    let d: unknown
    if (/json/i.test(req.headers.get('content-type') ?? '')) d = await r.json()
    else {
      const f = await r.formData()
      d = typeof f.get('_payload') === 'string' ? JSON.parse(f.get('_payload') as string) : Object.fromEntries(f)
    }
    const e = (d as { email?: unknown } | null)?.email
    return typeof e === 'string' ? e.toLowerCase().trim().slice(0, 200) : ''
  } catch {
    return ''
  }
}
