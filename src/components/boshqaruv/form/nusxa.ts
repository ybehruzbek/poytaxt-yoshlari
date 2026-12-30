/** Saqlanmagan shaklning brauzerdagi nusxasi: faqat shu kompyuterda, 7 kun turadi */
const BOSH = 'bq:nusxa:'
const MUDDAT = 7 * 86_400_000

export type Nusxa = { v: Record<string, unknown>; vaqt: string }

export function nusxaOl(kalit: string): Nusxa | null {
  try {
    const x = JSON.parse(localStorage.getItem(BOSH + kalit) ?? 'null') as { v?: Record<string, unknown>; at?: number } | null
    if (!x?.v || !x.at) return null
    if (Date.now() - x.at > MUDDAT) return (nusxaOchir(kalit), null)
    const d = new Date(x.at)
    const n = (y: number) => String(y).padStart(2, '0')
    return { v: x.v, vaqt: `${n(d.getDate())}.${n(d.getMonth() + 1)}.${d.getFullYear()}, ${n(d.getHours())}:${n(d.getMinutes())}` }
  } catch {
    return null
  }
}
export function nusxaYoz(kalit: string, v: Record<string, unknown>): void {
  try {
    localStorage.setItem(BOSH + kalit, JSON.stringify({ v, at: Date.now() }))
  } catch {
    // xotira to‘la yoki yopiq: saqlash tugmasi odatdagidek ishlayveradi
  }
}
export function nusxaOchir(kalit: string): void {
  try {
    localStorage.removeItem(BOSH + kalit)
  } catch {}
}
