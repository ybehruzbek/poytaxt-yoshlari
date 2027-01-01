/**
 * Bir necha xodim bir vaqtda ochib turgan og‘ir ro‘yxat bir marta hisoblanadi va bir necha soniya umumiy turadi. Yangi xabar kelsa yoki xodim
 * biror ish qilsa, `umumiyTozala` uni darhol eskirgan deb belgilaydi.
 */
const xotira = new Map<string, { t: number; p: Promise<unknown> }>()
export function umumiyOl<T>(k: string, ms: number, f: () => Promise<T>): Promise<T> {
  const bor = xotira.get(k)
  if (bor && Date.now() - bor.t < ms) return bor.p as Promise<T>
  if (xotira.size > 50) xotira.clear()
  const x = { t: Date.now(), p: f() }
  xotira.set(k, x)
  x.p.catch(() => xotira.get(k) === x && xotira.delete(k))
  return x.p
}
export const umumiyTozala = () => xotira.clear()
